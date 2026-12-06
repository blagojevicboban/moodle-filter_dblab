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
$string['ce_addattribute'] = 'Add attribute';
$string['ce_addend'] = 'Add entity';
$string['ce_addentity'] = 'Entity';
$string['ce_addgeneralization'] = 'Generalization (ISA)';
$string['ce_addrelationship'] = 'Relationship';
$string['ce_attributes'] = 'Attributes';
$string['ce_attrname'] = 'Attribute name';
$string['ce_canvas'] = 'ER diagram in Chen notation: drag entities and relationships to move them';
$string['ce_card'] = 'Cardinality (most instances of this entity for one of the other)';
$string['ce_children'] = 'Specializations';
$string['ce_composite'] = 'Components (comma separated)';
$string['ce_confirmreplace'] = 'Replace the model in the editor with the example?';
$string['ce_delete'] = 'Delete element';
$string['ce_derived'] = 'Derived';
$string['ce_disjoint'] = 'Disjoint (otherwise overlapping)';
$string['ce_elements'] = 'Elements';
$string['ce_ends'] = 'Entities in the relationship';
$string['ce_entity'] = 'Entity';
$string['ce_exportjson'] = 'Save JSON';
$string['ce_exportpng'] = 'PNG';
$string['ce_exportsvg'] = 'SVG';
$string['ce_generalization'] = 'ISA';
$string['ce_identifiedby'] = 'Identifying relationship';
$string['ce_identifying'] = 'Identifying relationship';
$string['ce_importfailed'] = 'The file is not an ER model (er-v1).';
$string['ce_importjson'] = 'Open JSON';
$string['ce_key'] = 'Key';
$string['ce_mode'] = 'Generalization as';
$string['ce_mode_children'] = 'a table for the parent and one for each child';
$string['ce_mode_concrete'] = 'a table for each child with the parent\'s attributes';
$string['ce_mode_single'] = 'one table with a type column';
$string['ce_multi'] = 'Multivalued';
$string['ce_name'] = 'Name';
$string['ce_needentities'] = 'Add at least two entities first.';
$string['ce_newattribute'] = 'attribute';
$string['ce_newentity'] = 'Entity';
$string['ce_newrelationship'] = 'relates';
$string['ce_noselection'] = 'Select an element in the drawing or in the list to edit it.';
$string['ce_note_derived'] = 'Derived attribute, not stored:';
$string['ce_note_overlapping'] = 'Overlapping specializations, a row may be of several kinds:';
$string['ce_notes'] = 'Notes';
$string['ce_parent'] = 'Parent entity';
$string['ce_presetchoose'] = 'Example task and model...';
$string['ce_presets'] = 'Example tasks';
$string['ce_problem_duplicateid'] = 'Two elements have the same id:';
$string['ce_problem_duplicatename'] = 'An entity name is empty or used twice:';
$string['ce_problem_generalization'] = 'The generalization needs a parent and other entities as specializations:';
$string['ce_problem_nokey'] = 'The entity has no key attribute:';
$string['ce_problem_noowner'] = 'The weak entity needs an identifying relationship with its owner:';
$string['ce_problem_relationship'] = 'The relationship needs two entities and cardinality 1 or N:';
$string['ce_problem_schema'] = 'This is not an er-v1 model.';
$string['ce_problems'] = 'The model cannot be translated yet:';
$string['ce_remove'] = 'Remove';
$string['ce_role'] = 'Role';
$string['ce_sql'] = 'Tables (SQL)';
$string['ce_total'] = 'Total participation';
$string['ce_translate'] = 'Translate to tables';
$string['ce_type'] = 'SQL type';
$string['ce_weak'] = 'Weak entity';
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
$string['fdall3nf'] = 'Every relation is in 3NF';
$string['fdassumed'] = '1NF is assumed: every value is atomic.';
$string['fdbcnf'] = 'The left side is not a superkey (breaks BCNF)';
$string['fdclosure'] = 'Closure';
$string['fdcover'] = 'Minimal cover';
$string['fdcovers'] = 'Keeps every attribute';
$string['fddecomposition'] = 'Suggested decomposition into 3NF';
$string['fderr_decomposition'] = 'Write a decomposition as R1(A, B); R2(B, C):';
$string['fderr_dependency'] = 'Write a dependency as A, B -> C:';
$string['fderr_relation'] = 'Start with a relation such as R(A, B, C):';
$string['fderr_toolarge'] = 'Too many attributes or dependencies.';
$string['fderr_unknownattr'] = 'Unknown attribute:';
$string['fdform'] = 'Normal form';
$string['fdhelp'] = 'First line: the relation, such as R(A, B, C). Then one dependency per line (A, B -> C). Optional lines: "closure: A, B" and "decomposition: R1(A, B); R2(B, C)".';
$string['fdkeys'] = 'Candidate keys';
$string['fdlossless'] = 'Lossless join';
$string['fdlost'] = 'Lost dependencies';
$string['fdno'] = 'no';
$string['fdnone'] = 'none';
$string['fdpartial'] = 'Partial dependency on a key (breaks 2NF)';
$string['fdpreserved'] = 'Preserves dependencies';
$string['fdtransitive'] = 'Transitive dependency (breaks 3NF)';
$string['fdyes'] = 'yes';
$string['fdyours'] = 'Your decomposition';
$string['filtername'] = 'DBLab Viewer';
$string['fromsql'] = 'Write my SQL as algebra';
$string['fullscreen'] = 'Full screen';
$string['importdb'] = 'Import';
$string['importdone'] = 'The database was restored from the file.';
$string['importfailed'] = 'The file could not be imported:';
$string['importtoolarge'] = 'The file is larger than 10 MB.';
$string['indexes'] = 'Indexes';
$string['lang_fd'] = 'Normalization';
$string['lang_ra'] = 'Relational algebra';
$string['language'] = 'Editor language';
$string['lockedhint'] = 'The other session holds a lock: finish its transaction with COMMIT or ROLLBACK.';
$string['mysqlbusy'] = 'The server is busy. Try again in a moment.';
$string['mysqleditor'] = 'SQL editor (MariaDB)';
$string['mysqlengine'] = 'MariaDB on the CodeLab runner';
$string['mysqlnolanguage'] = 'The CodeLab runner does not offer SQL on this site.';
$string['mysqlnotconfigured'] = 'The CodeLab runner is not set up on this site.';
$string['mysqlratelimit'] = 'Too many runs. Wait a minute and try again.';
$string['mysqlrun'] = 'Run on MariaDB';
$string['mysqlrunning'] = 'Running...';
$string['mysqltime'] = 'The run took too long and was stopped.';
$string['mysqltoolarge'] = 'The program is too large.';
$string['mysqlunavailable'] = 'The run is not available: the CodeLab editor plugin (tiny_codelab) is missing, or you may not run programs here.';
$string['notables'] = 'No tables in this database yet.';
$string['plancovering'] = 'covering index';
$string['planempty'] = 'Write a SELECT, UPDATE or DELETE statement to see its plan.';
$string['plannote'] = 'The script was run to build the plans and then undone.';
$string['planquery'] = 'Query plan';
$string['planscan'] = 'full scan';
$string['plansearch'] = 'index search';
$string['plantemp'] = 'temporary B-tree';
$string['pluginname'] = 'DBLab';
$string['presetgroup_bp2'] = 'Databases II';
$string['presetgroup_bp3'] = 'Databases III';
$string['presetselect'] = 'Presets...';
$string['privacy:metadata'] = 'The DBLab filter does not store any personal data.';
$string['queryok'] = 'Statement executed successfully.';
$string['raerr_ambiguous'] = 'Ambiguous attribute (qualify it or rename with ρ):';
$string['raerr_condition'] = 'Wrong condition:';
$string['raerr_degree'] = 'Both sides need the same number of attributes:';
$string['raerr_division'] = 'In R ÷ S every attribute of S must be in R, and R needs at least one more:';
$string['raerr_duplicate'] = 'The same attribute would appear twice (rename a relation with ρ):';
$string['raerr_empty'] = 'Enter an expression.';
$string['raerr_rename'] = 'Wrong renaming:';
$string['raerr_syntax'] = 'Cannot read the expression at:';
$string['raerr_toolong'] = 'The expression is too long.';
$string['raerr_unknownattr'] = 'Unknown attribute:';
$string['raerr_unknownrel'] = 'Unknown relation:';
$string['raerr_unsupported'] = 'This query cannot be written in the basic algebra, because of:';
$string['rahelp'] = 'Write σ[condition](R), π[a, b](R), ρ[S](R) or R ⋈ S; in words: select, project, rename, join, times, union, intersect, minus, divide. Separate several expressions with ;';
$string['raoperators'] = 'Algebra operators';
$string['rasql'] = 'SQL translation';
$string['ratree'] = 'Expression tree';
$string['resetdb'] = 'Reset DB';
$string['rows'] = 'rows';
$string['runfd'] = 'Analyse';
$string['runra'] = 'Evaluate';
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
$string['theme_contrast'] = 'high contrast';
$string['theme_dark'] = 'dark';
$string['theme_light'] = 'light';
$string['toggletheme'] = 'Colour theme';
$string['toolbar'] = 'DBLab toolbar';
$string['transactionopen'] = 'A transaction is open in this session: finish it with COMMIT or ROLLBACK.';
$string['triggers'] = 'Triggers';
$string['truncated'] = 'truncated';
$string['views'] = 'Views';
