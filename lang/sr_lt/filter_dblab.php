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
$string['fdall3nf'] = 'Svaka relacija je u 3NF';
$string['fdassumed'] = '1NF se podrazumeva: svaka vrednost je atomska.';
$string['fdbcnf'] = 'Leva strana nije superključ (narušava BCNF)';
$string['fdclosure'] = 'Zatvorenje';
$string['fdcover'] = 'Minimalno pokrivanje';
$string['fdcovers'] = 'Zadržava sve atribute';
$string['fddecomposition'] = 'Predlog dekompozicije u 3NF';
$string['fderr_decomposition'] = 'Dekompoziciju piši kao R1(A, B); R2(B, C):';
$string['fderr_dependency'] = 'Zavisnost piši kao A, B -> C:';
$string['fderr_relation'] = 'Počni relacijom, na primer R(A, B, C):';
$string['fderr_toolarge'] = 'Previše atributa ili zavisnosti.';
$string['fderr_unknownattr'] = 'Nepoznat atribut:';
$string['fdform'] = 'Normalna forma';
$string['fdhelp'] = 'Prvi red: relacija, na primer R(A, B, C). Zatim po jedna zavisnost u redu (A, B -> C). Neobavezni redovi: "closure: A, B" i "decomposition: R1(A, B); R2(B, C)".';
$string['fdkeys'] = 'Ključevi kandidati';
$string['fdlossless'] = 'Spoj bez gubitaka';
$string['fdlost'] = 'Izgubljene zavisnosti';
$string['fdno'] = 'ne';
$string['fdnone'] = 'nema';
$string['fdpartial'] = 'Delimična zavisnost od ključa (narušava 2NF)';
$string['fdpreserved'] = 'Čuva zavisnosti';
$string['fdtransitive'] = 'Tranzitivna zavisnost (narušava 3NF)';
$string['fdyes'] = 'da';
$string['fdyours'] = 'Tvoja dekompozicija';
$string['filtername'] = 'DBLab SQLite laboratorija';
$string['fromsql'] = 'Prepiši moj SQL u algebru';
$string['fullscreen'] = 'Ceo ekran';
$string['importdb'] = 'Uvezi';
$string['importdone'] = 'Baza je vraćena iz datoteke.';
$string['importfailed'] = 'Datoteka nije mogla da se uveze:';
$string['importtoolarge'] = 'Datoteka je veća od 10 MB.';
$string['indexes'] = 'Indeksi';
$string['lang_fd'] = 'Normalizacija';
$string['lang_ra'] = 'Relaciona algebra';
$string['language'] = 'Jezik editora';
$string['lockedhint'] = 'Druga sesija drži zaključavanje: završite njenu transakciju sa COMMIT ili ROLLBACK.';
$string['mysqlbusy'] = 'Server je zauzet. Pokušajte ponovo za trenutak.';
$string['mysqleditor'] = 'SQL editor (MariaDB)';
$string['mysqlengine'] = 'MariaDB na CodeLab runner-u';
$string['mysqlnolanguage'] = 'CodeLab runner na ovom sajtu ne nudi SQL.';
$string['mysqlnotconfigured'] = 'CodeLab runner nije podešen na ovom sajtu.';
$string['mysqlratelimit'] = 'Previše pokretanja. Sačekajte minut i pokušajte ponovo.';
$string['mysqlrun'] = 'Pokreni na MariaDB';
$string['mysqlrunning'] = 'Izvršavanje...';
$string['mysqltime'] = 'Izvršavanje je trajalo predugo i prekinuto je.';
$string['mysqltoolarge'] = 'Program je prevelik.';
$string['mysqlunavailable'] = 'Pokretanje nije dostupno: nedostaje dodatak CodeLab editora (tiny_codelab) ili ovde ne smete da pokrećete programe.';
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
$string['raerr_ambiguous'] = 'Dvosmislen atribut (navedi relaciju ili preimenuj sa ρ):';
$string['raerr_condition'] = 'Pogrešan uslov:';
$string['raerr_degree'] = 'Obe strane moraju imati isti broj atributa:';
$string['raerr_division'] = 'U R ÷ S svaki atribut iz S mora biti u R, a R mora imati još bar jedan:';
$string['raerr_duplicate'] = 'Isti atribut bi se pojavio dvaput (preimenuj relaciju sa ρ):';
$string['raerr_empty'] = 'Unesi izraz.';
$string['raerr_rename'] = 'Pogrešno preimenovanje:';
$string['raerr_syntax'] = 'Izraz se ne može pročitati kod:';
$string['raerr_toolong'] = 'Izraz je predugačak.';
$string['raerr_unknownattr'] = 'Nepoznat atribut:';
$string['raerr_unknownrel'] = 'Nepoznata relacija:';
$string['raerr_unsupported'] = 'Ovaj upit se ne može napisati u osnovnoj algebri zbog:';
$string['rahelp'] = 'Piši σ[uslov](R), π[a, b](R), ρ[S](R) ili R ⋈ S; rečima: select, project, rename, join, times, union, intersect, minus, divide. Više izraza razdvoj sa ;';
$string['raoperators'] = 'Operatori algebre';
$string['rasql'] = 'Prevod u SQL';
$string['ratree'] = 'Stablo izraza';
$string['resetdb'] = 'Resetuj bazu';
$string['rows'] = 'redova';
$string['runfd'] = 'Analiziraj';
$string['runra'] = 'Izračunaj';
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
$string['theme_contrast'] = 'visoki kontrast';
$string['theme_dark'] = 'tamna';
$string['theme_light'] = 'svetla';
$string['toggletheme'] = 'Tema boja';
$string['toolbar'] = 'DBLab traka sa alatkama';
$string['transactionopen'] = 'U ovoj sesiji je otvorena transakcija: završite je sa COMMIT ili ROLLBACK.';
$string['triggers'] = 'Okidači';
$string['truncated'] = 'skraćeno';
$string['views'] = 'Pogledi';
