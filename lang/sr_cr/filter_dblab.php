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
$string['ce_addattribute'] = 'Додај атрибут';
$string['ce_addend'] = 'Додај ентитет';
$string['ce_addentity'] = 'Ентитет';
$string['ce_addgeneralization'] = 'Генерализација (ISA)';
$string['ce_addrelationship'] = 'Веза';
$string['ce_attributes'] = 'Атрибути';
$string['ce_attrname'] = 'Назив атрибута';
$string['ce_canvas'] = 'ER дијаграм у Ченовој нотацији: превуците ентитете и везе да их померите';
$string['ce_card'] = 'Кардиналност (највише инстанци овог ентитета за једну инстанцу других)';
$string['ce_children'] = 'Специјализације';
$string['ce_composite'] = 'Компоненте (одвојене зарезом)';
$string['ce_confirmreplace'] = 'Заменити модел у едитору примером?';
$string['ce_delete'] = 'Обриши елемент';
$string['ce_derived'] = 'Изведени';
$string['ce_disjoint'] = 'Дисјунктна (иначе преклапајућа)';
$string['ce_elements'] = 'Елементи';
$string['ce_ends'] = 'Ентитети у вези';
$string['ce_entity'] = 'Ентитет';
$string['ce_exportjson'] = 'Сачувај JSON';
$string['ce_exportpng'] = 'PNG';
$string['ce_exportsvg'] = 'SVG';
$string['ce_generalization'] = 'ISA';
$string['ce_identifiedby'] = 'Идентификујућа веза';
$string['ce_identifying'] = 'Идентификујућа веза';
$string['ce_importfailed'] = 'Датотека није ER модел (er-v1).';
$string['ce_importjson'] = 'Отвори JSON';
$string['ce_key'] = 'Кључ';
$string['ce_mode'] = 'Генерализација као';
$string['ce_mode_children'] = 'табела за надређени и по једна за сваки подређени';
$string['ce_mode_concrete'] = 'табела за сваки подређени са атрибутима надређеног';
$string['ce_mode_single'] = 'једна табела са колоном типа';
$string['ce_multi'] = 'Вишезначни';
$string['ce_name'] = 'Назив';
$string['ce_needentities'] = 'Прво додајте бар два ентитета.';
$string['ce_newattribute'] = 'атрибут';
$string['ce_newentity'] = 'Ентитет';
$string['ce_newrelationship'] = 'повезује';
$string['ce_noselection'] = 'Изаберите елемент на цртежу или у листи да бисте га мењали.';
$string['ce_note_derived'] = 'Изведени атрибут, не чува се:';
$string['ce_note_overlapping'] = 'Преклапајуће специјализације, ред може бити више врста:';
$string['ce_notes'] = 'Напомене';
$string['ce_parent'] = 'Надређени ентитет';
$string['ce_presetchoose'] = 'Пример задатка и модела...';
$string['ce_presets'] = 'Примери задатака';
$string['ce_problem_duplicateid'] = 'Два елемента имају исти id:';
$string['ce_problem_duplicatename'] = 'Назив ентитета је празан или се понавља:';
$string['ce_problem_generalization'] = 'Генерализација тражи надређени ентитет и друге ентитете као специјализације:';
$string['ce_problem_nokey'] = 'Ентитет нема кључни атрибут:';
$string['ce_problem_noowner'] = 'Слаб ентитет тражи идентификујућу везу са власником:';
$string['ce_problem_relationship'] = 'Веза тражи два ентитета и кардиналност 1 или N:';
$string['ce_problem_schema'] = 'Ово није er-v1 модел.';
$string['ce_problems'] = 'Модел још не може да се преведе:';
$string['ce_remove'] = 'Уклони';
$string['ce_role'] = 'Улога';
$string['ce_sql'] = 'Табеле (SQL)';
$string['ce_total'] = 'Обавезно учешће';
$string['ce_translate'] = 'Преведи у табеле';
$string['ce_type'] = 'SQL тип';
$string['ce_weak'] = 'Слаб ентитет';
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
$string['fdall3nf'] = 'Свака релација је у 3NF';
$string['fdassumed'] = '1NF се подразумева: свака вредност је атомска.';
$string['fdbcnf'] = 'Лева страна није суперкључ (нарушава BCNF)';
$string['fdclosure'] = 'Затворење';
$string['fdcover'] = 'Минимално покривање';
$string['fdcovers'] = 'Задржава све атрибуте';
$string['fddecomposition'] = 'Предлог декомпозиције у 3NF';
$string['fderr_decomposition'] = 'Декомпозицију пиши као R1(A, B); R2(B, C):';
$string['fderr_dependency'] = 'Зависност пиши као A, B -> C:';
$string['fderr_relation'] = 'Почни релацијом, на пример R(A, B, C):';
$string['fderr_toolarge'] = 'Превише атрибута или зависности.';
$string['fderr_unknownattr'] = 'Непознат атрибут:';
$string['fdform'] = 'Нормална форма';
$string['fdhelp'] = 'Први ред: релација, на пример R(A, B, C). Затим по једна зависност у реду (A, B -> C). Необавезни редови: "closure: A, B" и "decomposition: R1(A, B); R2(B, C)".';
$string['fdkeys'] = 'Кључеви кандидати';
$string['fdlossless'] = 'Спој без губитака';
$string['fdlost'] = 'Изгубљене зависности';
$string['fdno'] = 'не';
$string['fdnone'] = 'нема';
$string['fdpartial'] = 'Делимична зависност од кључа (нарушава 2NF)';
$string['fdpreserved'] = 'Чува зависности';
$string['fdtransitive'] = 'Транзитивна зависност (нарушава 3NF)';
$string['fdyes'] = 'да';
$string['fdyours'] = 'Твоја декомпозиција';
$string['filtername'] = 'DBLab SQLite лабораторија';
$string['fromsql'] = 'Препиши мој SQL у алгебру';
$string['fullscreen'] = 'Цео екран';
$string['importdb'] = 'Увези';
$string['importdone'] = 'База је враћена из датотеке.';
$string['importfailed'] = 'Датотека није могла да се увезе:';
$string['importtoolarge'] = 'Датотека је већа од 10 MB.';
$string['indexes'] = 'Индекси';
$string['lang_fd'] = 'Нормализација';
$string['lang_ra'] = 'Релациона алгебра';
$string['language'] = 'Језик едитора';
$string['lockedhint'] = 'Друга сесија држи закључавање: завршите њену трансакцију са COMMIT или ROLLBACK.';
$string['mysqlbusy'] = 'Сервер је заузет. Покушајте поново за тренутак.';
$string['mysqleditor'] = 'SQL едитор (MariaDB)';
$string['mysqlengine'] = 'MariaDB на CodeLab runner-у';
$string['mysqlnolanguage'] = 'CodeLab runner на овом сајту не нуди SQL.';
$string['mysqlnotconfigured'] = 'CodeLab runner није подешен на овом сајту.';
$string['mysqlratelimit'] = 'Превише покретања. Сачекајте минут и покушајте поново.';
$string['mysqlrun'] = 'Покрени на MariaDB';
$string['mysqlrunning'] = 'Извршавање...';
$string['mysqltime'] = 'Извршавање је трајало предуго и прекинуто је.';
$string['mysqltoolarge'] = 'Програм је превелик.';
$string['mysqlunavailable'] = 'Покретање није доступно: недостаје додатак CodeLab едитора (tiny_codelab) или овде не смете да покрећете програме.';
$string['notables'] = 'Још нема табела у овој бази.';
$string['plancovering'] = 'покривајући индекс';
$string['planempty'] = 'Напишите SELECT, UPDATE или DELETE наредбу да бисте видели њен план.';
$string['plannote'] = 'Скрипта је извршена ради израде планова, а затим поништена.';
$string['planquery'] = 'План упита';
$string['planscan'] = 'читање целе табеле';
$string['plansearch'] = 'претрага по индексу';
$string['plantemp'] = 'привремено B-стабло';
$string['pluginname'] = 'DBLab';
$string['presetgroup_bp2'] = 'Базе података II';
$string['presetgroup_bp3'] = 'Базе података III';
$string['presetselect'] = 'Готове вежбе...';
$string['privacy:metadata'] = 'Филтер DBLab не чува никакве личне податке.';
$string['queryok'] = 'Упит је успешно извршен.';
$string['raerr_ambiguous'] = 'Двосмислен атрибут (наведи релацију или преименуј са ρ):';
$string['raerr_condition'] = 'Погрешан услов:';
$string['raerr_degree'] = 'Обе стране морају имати исти број атрибута:';
$string['raerr_division'] = 'У R ÷ S сваки атрибут из S мора бити у R, а R мора имати још бар један:';
$string['raerr_duplicate'] = 'Исти атрибут би се појавио двапут (преименуј релацију са ρ):';
$string['raerr_empty'] = 'Унеси израз.';
$string['raerr_rename'] = 'Погрешно преименовање:';
$string['raerr_syntax'] = 'Израз се не може прочитати код:';
$string['raerr_toolong'] = 'Израз је предугачак.';
$string['raerr_unknownattr'] = 'Непознат атрибут:';
$string['raerr_unknownrel'] = 'Непозната релација:';
$string['raerr_unsupported'] = 'Овај упит се не може написати у основној алгебри због:';
$string['rahelp'] = 'Пиши σ[услов](R), π[a, b](R), ρ[S](R) или R ⋈ S; речима: select, project, rename, join, times, union, intersect, minus, divide. Више израза раздвој са ;';
$string['raoperators'] = 'Оператори алгебре';
$string['rasql'] = 'Превод у SQL';
$string['ratree'] = 'Стабло израза';
$string['resetdb'] = 'Ресетуј базу';
$string['rows'] = 'редова';
$string['runfd'] = 'Анализирај';
$string['runra'] = 'Израчунај';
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
$string['theme_contrast'] = 'високи контраст';
$string['theme_dark'] = 'тамна';
$string['theme_light'] = 'светла';
$string['toggletheme'] = 'Тема боја';
$string['toolbar'] = 'DBLab трака са алаткама';
$string['transactionopen'] = 'У овој сесији је отворена трансакција: завршите је са COMMIT или ROLLBACK.';
$string['triggers'] = 'Окидачи';
$string['truncated'] = 'скраћено';
$string['views'] = 'Погледи';
