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
 * Language strings (sr_cr) for filter_dblab.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['backup'] = 'Резервна копија';
$string['backuphelp'] = 'Увоз замењује тренутну базу. „Ресетуј базу“ враћа скуп података.';
$string['dataset_biblioteka'] = 'Библиотека';
$string['dataset_bolnica'] = 'Болница';
$string['dataset_filmovi'] = 'Филмови';
$string['dataset_kompanija'] = 'Компанија / HR';
$string['dataset_prodavnica'] = 'Продавница';
$string['dataset_skola'] = 'Школа';
$string['datasetselect'] = 'База података';
$string['diffstatus'] = 'Разлика';
$string['eraddcol'] = 'Додај колону';
$string['eraddrelation'] = '+ Веза';
$string['eraddrow'] = 'Додај ред';
$string['eraddtable'] = '+ Табела';
$string['erarialocked'] = 'закључана';
$string['erariatable'] = '{$a->name}: {$a->cols}';
$string['erautolayout'] = 'Ауто-распоред';
$string['ercanvaslabel'] = 'Површина ЕР дијаграма';
$string['ercardinality'] = 'Кардиналност';
$string['erchen'] = 'Chen';
$string['ercoldefault'] = 'Подразумевано';
$string['ercolname'] = 'Колона';
$string['ercoltype'] = 'Тип';
$string['ercrowsfoot'] = 'Crow\'s Foot';
$string['ercsvimport'] = 'Увези CSV';
$string['ercsvinvalid'] = 'CSV фајл мора имати ред са заглављем и бар један ред података.';
$string['erdeletetable'] = 'Обриши табелу';
$string['erdiagram'] = 'ЕР дијаграм';
$string['ereditdata'] = 'Измени пробне редове: {$a}';
$string['eredittable'] = 'Измени табелу: {$a}';
$string['erempty'] = 'Још нема дефинисаних табела. Додајте табелу или напишите CREATE TABLE у SQL-у.';
$string['erexportpng'] = 'PNG';
$string['erexportsvg'] = 'SVG';
$string['erfit'] = 'Уклопи';
$string['erfromcol'] = 'Колона страног кључа';
$string['erfromtable'] = 'Из табеле';
$string['ergenerate'] = 'Генериши';
$string['ergeneratecount'] = 'Редова';
$string['erjunctionname'] = 'Име везне табеле';
$string['erlintcircular'] = 'Циркуларна референца страног кључа ({$a})';
$string['erlintcount'] = 'Упозорења ({$a})';
$string['erlintfkmismatch'] = 'Тип страног кључа не одговара референцираном примарном кључу ({$a})';
$string['erlintinsert'] = 'INSERT наредба не одговара колонама табеле ({$a})';
$string['erlintlocked'] = 'Закључана табела из поставке не може се мењати ни брисати ({$a})';
$string['erlintmissingpk'] = 'Табела нема PRIMARY KEY';
$string['erlinttitle'] = 'Упозорења шеме';
$string['erlintvarchar'] = 'VARCHAR колона нема задату дужину ({$a})';
$string['erlocked'] = 'Закључано';
$string['ernotation'] = 'Нотација';
$string['errelationinvalid'] = 'Изаберите исправне табеле и колоне за везу.';
$string['erremovecol'] = 'Уклони';
$string['errhint_title'] = 'Објашњење грешке';
$string['erroutines'] = 'Процедуре и функције: {$a}';
$string['ersyntaxerror'] = 'Синтаксна грешка у SQL-у - приказана последња исправна шема';
$string['ertableinvalid'] = 'Унесите име табеле и бар једну колону.';
$string['ertablename'] = 'Име табеле';
$string['ertocol'] = 'Референцирана колона';
$string['ertotable'] = 'Референцирана табела';
$string['erzoom'] = 'Зумирање';
$string['erzoomin'] = 'Увећај';
$string['erzoomout'] = 'Умањи';
$string['executedin'] = 'Извршено за';
$string['exitfullscreen'] = 'Изађи из целог екрана';
$string['exportcsv'] = 'Извези CSV';
$string['exportdbfile'] = 'Извези .sqlite';
$string['exportsql'] = 'Извези SQL';
$string['filtername'] = 'DBLab SQLite лабораторија';
$string['fullscreen'] = 'Цео екран';
$string['importdb'] = 'Увези';
$string['importdone'] = 'База је враћена из датотеке.';
$string['importfailed'] = 'Датотека није могла да се увезе:';
$string['importtoolarge'] = 'Датотека је већа од 10 MB.';
$string['indexes'] = 'Индекси';
$string['lockedhint'] = 'Друга сесија држи закључавање: завршите њену трансакцију са COMMIT или ROLLBACK.';
$string['notables'] = 'Још нема табела у овој бази.';
$string['plancovering'] = 'покривајући индекс';
$string['planempty'] = 'Напишите SELECT, UPDATE или DELETE наредбу да бисте видели њен план.';
$string['plannote'] = 'Скрипта је извршена ради израде планова, а затим поништена.';
$string['planquery'] = 'План упита';
$string['planscan'] = 'читање целе табеле';
$string['plansearch'] = 'претрага по индексу';
$string['plantemp'] = 'привремено B-стабло';
$string['pluginname'] = 'DBLab';
$string['presetselect'] = 'Готове вежбе...';
$string['privacy:metadata'] = 'Филтер DBLab не чува никакве личне податке.';
$string['queryok'] = 'Упит је успешно извршен.';
$string['resetdb'] = 'Ресетуј базу';
$string['rows'] = 'редова';
$string['runsql'] = 'Покрени SQL';
$string['schematables'] = 'Табеле';
$string['secondsession'] = 'Друга сесија';
$string['sessiona'] = 'Сесија А';
$string['sessionb'] = 'Сесија Б';
$string['sessions'] = 'Сесије';
$string['sqleditor'] = 'SQL уређивач';
$string['sqlschema'] = 'Табеле';
$string['sqlschemafk'] = 'Повезано са {$a}';
$string['sqlschemamore'] = '+{$a} још ред(ова)';
$string['sqlschemarows'] = '{$a} ред(ова)';
$string['stepempty'] = 'Напиши SELECT упит да би га пратио корак по корак.';
$string['stepsql'] = 'Корак по корак';
$string['toolbar'] = 'DBLab трака са алаткама';
$string['transactionopen'] = 'У овој сесији је отворена трансакција: завршите је са COMMIT или ROLLBACK.';
$string['triggers'] = 'Окидачи';
$string['truncated'] = 'скраћено';
$string['views'] = 'Погледи';
