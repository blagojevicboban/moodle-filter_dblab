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
 * Language strings (en) for filter_dblab.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['backup'] = 'Backup';
$string['backuphelp'] = 'Importing replaces the current database. Reset DB brings back the dataset.';
$string['dataset_biblioteka'] = 'Library';
$string['dataset_bolnica'] = 'Hospital';
$string['dataset_filmovi'] = 'Movies';
$string['dataset_kompanija'] = 'Company / HR';
$string['dataset_prodavnica'] = 'Online Store';
$string['dataset_skola'] = 'School';
$string['datasetselect'] = 'Dataset';
$string['diffstatus'] = 'Diff';
$string['eraddcol'] = 'Add column';
$string['eraddrelation'] = '+ Relation';
$string['eraddrow'] = 'Add row';
$string['eraddtable'] = '+ Table';
$string['erarialocked'] = 'locked';
$string['erariatable'] = '{$a->name}: {$a->cols}';
$string['erautolayout'] = 'Auto layout';
$string['ercanvaslabel'] = 'ER diagram canvas';
$string['ercardinality'] = 'Cardinality';
$string['erchen'] = 'Chen';
$string['ercoldefault'] = 'Default';
$string['ercolname'] = 'Column';
$string['ercoltype'] = 'Type';
$string['ercrowsfoot'] = 'Crow\'s Foot';
$string['ercsvimport'] = 'Import CSV';
$string['ercsvinvalid'] = 'The CSV file needs a header row and at least one row of data.';
$string['erdeletetable'] = 'Delete table';
$string['erdiagram'] = 'ER diagram';
$string['ereditdata'] = 'Edit sample rows: {$a}';
$string['eredittable'] = 'Edit table: {$a}';
$string['erempty'] = 'No tables defined yet. Add a table or write CREATE TABLE in SQL.';
$string['erexportpng'] = 'PNG';
$string['erexportsvg'] = 'SVG';
$string['erfit'] = 'Fit';
$string['erfromcol'] = 'Foreign key column';
$string['erfromtable'] = 'From table';
$string['ergenerate'] = 'Generate';
$string['ergeneratecount'] = 'Rows';
$string['erjunctionname'] = 'Junction table name';
$string['erlintcircular'] = 'Circular foreign key reference ({$a})';
$string['erlintcount'] = 'Warnings ({$a})';
$string['erlintfkmismatch'] = 'Foreign key type does not match referenced primary key ({$a})';
$string['erlintinsert'] = 'INSERT statement does not match table columns ({$a})';
$string['erlintlocked'] = 'Locked setup table cannot be altered or dropped ({$a})';
$string['erlintmissingpk'] = 'Table has no PRIMARY KEY';
$string['erlinttitle'] = 'Schema warnings';
$string['erlintvarchar'] = 'VARCHAR column has no length ({$a})';
$string['erlocked'] = 'Locked';
$string['ernotation'] = 'Notation';
$string['errelationinvalid'] = 'Choose valid tables and columns for the relationship.';
$string['erremovecol'] = 'Remove';
$string['errhint_title'] = 'Error explanation';
$string['erroutines'] = 'Procedures and functions: {$a}';
$string['ersyntaxerror'] = 'SQL syntax error - showing last valid schema';
$string['ertableinvalid'] = 'Enter a table name and at least one column.';
$string['ertablename'] = 'Table name';
$string['ertocol'] = 'Referenced column';
$string['ertotable'] = 'Referenced table';
$string['erzoom'] = 'Zoom';
$string['erzoomin'] = 'Zoom in';
$string['erzoomout'] = 'Zoom out';
$string['executedin'] = 'Executed in';
$string['exitfullscreen'] = 'Exit full screen';
$string['exportcsv'] = 'Export CSV';
$string['exportdbfile'] = 'Export .sqlite';
$string['exportsql'] = 'Export SQL';
$string['filtername'] = 'DBLab Viewer';
$string['fullscreen'] = 'Full screen';
$string['importdb'] = 'Import';
$string['importdone'] = 'The database was restored from the file.';
$string['importfailed'] = 'The file could not be imported:';
$string['importtoolarge'] = 'The file is larger than 10 MB.';
$string['indexes'] = 'Indexes';
$string['lockedhint'] = 'The other session holds a lock: finish its transaction with COMMIT or ROLLBACK.';
$string['notables'] = 'No tables in this database yet.';
$string['plancovering'] = 'covering index';
$string['planempty'] = 'Write a SELECT, UPDATE or DELETE statement to see its plan.';
$string['plannote'] = 'The script was run to build the plans and then undone.';
$string['planquery'] = 'Query plan';
$string['planscan'] = 'full scan';
$string['plansearch'] = 'index search';
$string['plantemp'] = 'temporary B-tree';
$string['pluginname'] = 'DBLab';
$string['presetselect'] = 'Presets...';
$string['privacy:metadata'] = 'The DBLab filter does not store any personal data.';
$string['queryok'] = 'Statement executed successfully.';
$string['resetdb'] = 'Reset DB';
$string['rows'] = 'rows';
$string['runsql'] = 'Run SQL';
$string['schematables'] = 'Tables';
$string['secondsession'] = 'Second session';
$string['sessiona'] = 'Session A';
$string['sessionb'] = 'Session B';
$string['sessions'] = 'Sessions';
$string['sqleditor'] = 'SQL editor';
$string['sqlschema'] = 'Tables';
$string['sqlschemafk'] = 'References {$a}';
$string['sqlschemamore'] = '+{$a} more row(s)';
$string['sqlschemarows'] = '{$a} row(s)';
$string['stepempty'] = 'Write a SELECT query to inspect it step by step.';
$string['stepsql'] = 'Step';
$string['toolbar'] = 'DBLab toolbar';
$string['transactionopen'] = 'A transaction is open in this session: finish it with COMMIT or ROLLBACK.';
$string['triggers'] = 'Triggers';
$string['truncated'] = 'truncated';
$string['views'] = 'Views';
