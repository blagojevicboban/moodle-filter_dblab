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
 * Language strings (sr_lt) for filter_dblab.
 *
 * @package    filter_dblab
 * @copyright  2026 Boban Blagojević
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$string['backup'] = 'Rezervna kopija';
$string['backuphelp'] = 'Uvoz zamenjuje trenutnu bazu. „Resetuj bazu“ vraća skup podataka.';
$string['dataset_biblioteka'] = 'Biblioteka';
$string['dataset_bolnica'] = 'Bolnica';
$string['dataset_filmovi'] = 'Filmovi';
$string['dataset_kompanija'] = 'Kompanija / HR';
$string['dataset_prodavnica'] = 'Prodavnica';
$string['dataset_skola'] = 'Škola';
$string['datasetselect'] = 'Baza podataka';
$string['diffstatus'] = 'Razlika';
$string['eraddcol'] = 'Dodaj kolonu';
$string['eraddrelation'] = '+ Veza';
$string['eraddrow'] = 'Dodaj red';
$string['eraddtable'] = '+ Tabela';
$string['erarialocked'] = 'zaključana';
$string['erariatable'] = '{$a->name}: {$a->cols}';
$string['erautolayout'] = 'Auto-raspored';
$string['ercanvaslabel'] = 'Površina ER dijagrama';
$string['ercardinality'] = 'Kardinalnost';
$string['erchen'] = 'Chen';
$string['ercoldefault'] = 'Podrazumevano';
$string['ercolname'] = 'Kolona';
$string['ercoltype'] = 'Tip';
$string['ercrowsfoot'] = 'Crow\'s Foot';
$string['ercsvimport'] = 'Uvezi CSV';
$string['ercsvinvalid'] = 'CSV fajl mora imati red sa zaglavljem i bar jedan red podataka.';
$string['erdeletetable'] = 'Obriši tabelu';
$string['erdiagram'] = 'ER dijagram';
$string['ereditdata'] = 'Izmeni probne redove: {$a}';
$string['eredittable'] = 'Izmeni tabelu: {$a}';
$string['erempty'] = 'Još nema definisanih tabela. Dodajte tabelu ili napišite CREATE TABLE u SQL-u.';
$string['erexportpng'] = 'PNG';
$string['erexportsvg'] = 'SVG';
$string['erfit'] = 'Uklopi';
$string['erfromcol'] = 'Kolona stranog ključa';
$string['erfromtable'] = 'Iz tabele';
$string['ergenerate'] = 'Generiši';
$string['ergeneratecount'] = 'Redova';
$string['erjunctionname'] = 'Ime vezne tabele';
$string['erlintcircular'] = 'Cirkularna referenca stranog ključa ({$a})';
$string['erlintcount'] = 'Upozorenja ({$a})';
$string['erlintfkmismatch'] = 'Tip stranog ključa ne odgovara referenciranom primarnom ključu ({$a})';
$string['erlintinsert'] = 'INSERT naredba ne odgovara kolonama tabele ({$a})';
$string['erlintlocked'] = 'Zaključana tabela iz postavke ne može se menjati ni brisati ({$a})';
$string['erlintmissingpk'] = 'Tabela nema PRIMARY KEY';
$string['erlinttitle'] = 'Upozorenja šeme';
$string['erlintvarchar'] = 'VARCHAR kolona nema zadatu dužinu ({$a})';
$string['erlocked'] = 'Zaključano';
$string['ernotation'] = 'Notacija';
$string['errelationinvalid'] = 'Izaberite ispravne tabele i kolone za vezu.';
$string['erremovecol'] = 'Ukloni';
$string['errhint_title'] = 'Objašnjenje greške';
$string['erroutines'] = 'Procedure i funkcije: {$a}';
$string['ersyntaxerror'] = 'Sintaksna greška u SQL-u - prikazana poslednja ispravna šema';
$string['ertableinvalid'] = 'Unesite ime tabele i bar jednu kolonu.';
$string['ertablename'] = 'Ime tabele';
$string['ertocol'] = 'Referencirana kolona';
$string['ertotable'] = 'Referencirana tabela';
$string['erzoom'] = 'Zumiranje';
$string['erzoomin'] = 'Uvećaj';
$string['erzoomout'] = 'Umanji';
$string['executedin'] = 'Izvršeno za';
$string['exitfullscreen'] = 'Izađi iz celog ekrana';
$string['exportcsv'] = 'Izvezi CSV';
$string['exportdbfile'] = 'Izvezi .sqlite';
$string['exportsql'] = 'Izvezi SQL';
$string['filtername'] = 'DBLab SQLite laboratorija';
$string['fullscreen'] = 'Ceo ekran';
$string['importdb'] = 'Uvezi';
$string['importdone'] = 'Baza je vraćena iz datoteke.';
$string['importfailed'] = 'Datoteka nije mogla da se uveze:';
$string['importtoolarge'] = 'Datoteka je veća od 10 MB.';
$string['indexes'] = 'Indeksi';
$string['lockedhint'] = 'Druga sesija drži zaključavanje: završite njenu transakciju sa COMMIT ili ROLLBACK.';
$string['notables'] = 'Još nema tabela u ovoj bazi.';
$string['plancovering'] = 'pokrivajući indeks';
$string['planempty'] = 'Napišite SELECT, UPDATE ili DELETE naredbu da biste videli njen plan.';
$string['plannote'] = 'Skripta je izvršena radi izrade planova, a zatim poništena.';
$string['planquery'] = 'Plan upita';
$string['planscan'] = 'čitanje cele tabele';
$string['plansearch'] = 'pretraga po indeksu';
$string['plantemp'] = 'privremeno B-stablo';
$string['pluginname'] = 'DBLab';
$string['presetselect'] = 'Gotove vežbe...';
$string['privacy:metadata'] = 'Filter DBLab ne čuva nikakve lične podatke.';
$string['queryok'] = 'Upit je uspešno izvršen.';
$string['resetdb'] = 'Resetuj bazu';
$string['rows'] = 'redova';
$string['runsql'] = 'Pokreni SQL';
$string['schematables'] = 'Tabele';
$string['secondsession'] = 'Druga sesija';
$string['sessiona'] = 'Sesija A';
$string['sessionb'] = 'Sesija B';
$string['sessions'] = 'Sesije';
$string['sqleditor'] = 'SQL uređivač';
$string['sqlschema'] = 'Tabele';
$string['sqlschemafk'] = 'Povezano sa {$a}';
$string['sqlschemamore'] = '+{$a} još red(ova)';
$string['sqlschemarows'] = '{$a} red(ova)';
$string['stepempty'] = 'Napiši SELECT upit da bi ga pratio korak po korak.';
$string['stepsql'] = 'Korak po korak';
$string['toolbar'] = 'DBLab traka sa alatkama';
$string['transactionopen'] = 'U ovoj sesiji je otvorena transakcija: završite je sa COMMIT ili ROLLBACK.';
$string['triggers'] = 'Okidači';
$string['truncated'] = 'skraćeno';
$string['views'] = 'Pogledi';
