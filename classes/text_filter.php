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

/**
 * DBLab interactive SQLite WASM filter.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace filter_dblab;

/**
 * Turns embedded DBLab containers (.dblab-embed / data-dblab) into live client-side SQLite labs.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class text_filter extends \core_filters\text_filter {
    /** @var \WeakMap|null Pages where viewer::init has already been scheduled. */
    private static ?\WeakMap $initialised = null;

    /**
     * Load the DBLab viewer AMD module when text contains a DBLab container.
     *
     * @param string $text
     * @param array $options
     * @return string
     */
    public function filter($text, array $options = []) {
        global $CFG, $PAGE;
        if (!is_string($text) || (strpos($text, 'dblab-embed') === false && strpos($text, 'data-dblab') === false)) {
            return $text;
        }
        if (self::$initialised === null) {
            self::$initialised = new \WeakMap();
        }
        if (isset(self::$initialised[$PAGE])) {
            return $text;
        }
        self::$initialised[$PAGE] = true;
        $sqljsbase = $CFG->wwwroot . '/filter/dblab/thirdparty/sqljs';
        // The class view and follow the teacher: students keep their copies, teachers see the class and broadcast.
        $context = $PAGE->context;
        $work = ['contextid' => $context->id, 'share' => false, 'view' => false, 'broadcast' => false, 'follow' => false];
        if (isloggedin() && !isguestuser() && $context->get_course_context(false)) {
            $work['share'] = has_capability('filter/dblab:sharework', $context);
            $work['view'] = has_capability('filter/dblab:viewclasswork', $context);
            $work['broadcast'] = has_capability('filter/dblab:broadcast', $context);
            $work['follow'] = !$work['broadcast'];
        }
        // The tutor character (local_labtutor, optional): null when the plugin is missing or off on this page.
        $tutor = class_exists('\\local_labtutor\\local\\tutor') ? \local_labtutor\local\tutor::config($context) : null;
        $PAGE->requires->js_call_amd('filter_dblab/viewer', 'init', [[
            'sqljsBase' => $sqljsbase,
            'contextid' => $this->context->id,
            'work' => $work,
            'tutor' => $tutor,
            'datalang' => get_config('filter_dblab', 'datalang') === 'sr' ? 'sr' : 'en',
        ]]);
        return $text;
    }
}
