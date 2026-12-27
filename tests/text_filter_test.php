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

use context_system;

/**
 * Unit tests for filter_dblab\text_filter.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers     \filter_dblab\text_filter
 */
final class text_filter_test extends \advanced_testcase {
    /**
     * Text without DBLab markers leaves the page requirements untouched.
     */
    public function test_ignores_plain_text(): void {
        global $PAGE;
        $this->resetAfterTest();
        $PAGE = new \moodle_page();
        $PAGE->set_context(context_system::instance());

        $filter = new text_filter(context_system::instance(), []);
        $html = '<p>Plain SQL text without embed.</p>';
        $this->assertSame($html, $filter->filter($html));

        $code = $PAGE->requires->get_end_code();
        $this->assertStringNotContainsString('filter_dblab/viewer', $code);
    }

    /**
     * Filtering multiple DBLab blocks on the same page schedules viewer::init only once.
     */
    public function test_deduplicates_viewer_init_per_page(): void {
        global $PAGE;
        $this->resetAfterTest();
        set_config('datalang', 'en', 'filter_dblab');

        $PAGE = new \moodle_page();
        $PAGE->set_context(context_system::instance());
        $filter = new text_filter(context_system::instance(), []);

        $block = '<div class="dblab-embed" data-dblab="{}"></div>';
        $this->assertSame($block, $filter->filter($block));
        $this->assertSame($block, $filter->filter($block));

        $code = $PAGE->requires->get_end_code();
        $this->assertSame(1, substr_count($code, "require(['filter_dblab/viewer']"));
    }
}
