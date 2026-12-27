<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

namespace filter_dblab;

use context_course;
use core_privacy\local\metadata\collection;
use core_privacy\local\request\approved_contextlist;
use core_privacy\local\request\writer;
use filter_dblab\external\live;
use filter_dblab\privacy\provider;
use filter_dblab\task\cleanup_work;

/**
 * Unit tests for Privacy API, orphan observer and scheduled cleanup task of filter_dblab.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \filter_dblab\privacy\provider
 * @covers     \filter_dblab\observer
 * @covers     \filter_dblab\task\cleanup_work
 */
final class privacy_and_cleanup_test extends \advanced_testcase {
    /**
     * Privacy metadata declares both filter_dblab_work and filter_dblab_live tables.
     */
    public function test_privacy_metadata_and_export_delete(): void {
        global $DB;
        $this->resetAfterTest();

        $collection = new collection('filter_dblab');
        $items = provider::get_metadata($collection)->get_collection();
        $names = array_map(fn($item) => $item->get_name(), $items);
        $this->assertSame(['filter_dblab_work', 'filter_dblab_live'], $names);

        $course = $this->getDataGenerator()->create_course();
        $ctx = context_course::instance($course->id);
        $user = $this->getDataGenerator()->create_user();

        $DB->insert_record('filter_dblab_work', (object) [
            'contextid' => $ctx->id,
            'slot' => 'slot1',
            'userid' => $user->id,
            'state' => '{"t":"SELECT 1;"}',
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_dblab_live', (object) [
            'contextid' => $ctx->id,
            'slot' => 'slot1',
            'userid' => $user->id,
            'state' => '{"t":"SELECT 2;"}',
            'extra' => '',
            'active' => 1,
            'timemodified' => time(),
        ]);

        $ctxlist = provider::get_contexts_for_userid($user->id);
        $this->assertEquals([$ctx->id], $ctxlist->get_contextids());

        $approved = new approved_contextlist($user, 'filter_dblab', [$ctx->id]);
        provider::export_user_data($approved);
        $this->assertNotEmpty(writer::with_context($ctx)->get_data([get_string('privacy:path', 'filter_dblab')]));

        provider::delete_data_for_user($approved);
        $this->assertSame(0, $DB->count_records('filter_dblab_work', ['userid' => $user->id]));
        $this->assertSame(0, $DB->count_records('filter_dblab_live', ['userid' => $user->id]));
    }

    /**
     * Observer and cleanup task remove orphan context rows and stale live broadcasts.
     */
    public function test_observer_and_cleanup_task(): void {
        global $DB;
        $this->resetAfterTest();

        $course = $this->getDataGenerator()->create_course();
        $ctx = context_course::instance($course->id);
        $user = $this->getDataGenerator()->create_user();
        $missingctxid = 99999999;

        $DB->insert_record('filter_dblab_work', (object) [
            'contextid' => $ctx->id,
            'slot' => 'valid',
            'userid' => $user->id,
            'state' => '{}',
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_dblab_work', (object) [
            'contextid' => $missingctxid,
            'slot' => 'orphan',
            'userid' => $user->id,
            'state' => '{}',
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_dblab_live', (object) [
            'contextid' => $ctx->id,
            'slot' => 'fresh',
            'userid' => $user->id,
            'state' => '{}',
            'extra' => '',
            'active' => 1,
            'timemodified' => time(),
        ]);
        $DB->insert_record('filter_dblab_live', (object) [
            'contextid' => $ctx->id,
            'slot' => 'stale',
            'userid' => $user->id,
            'state' => '{}',
            'extra' => '',
            'active' => 1,
            'timemodified' => time() - live::ALIVE - 60,
        ]);

        observer::remove_orphans();
        $this->assertSame(1, $DB->count_records('filter_dblab_work'));
        $this->assertTrue($DB->record_exists('filter_dblab_work', ['slot' => 'valid']));

        $task = new cleanup_work();
        $this->assertNotEmpty($task->get_name());
        $task->execute();
        $this->assertSame(1, $DB->count_records('filter_dblab_live'));
        $this->assertTrue($DB->record_exists('filter_dblab_live', ['slot' => 'fresh']));
    }
}
