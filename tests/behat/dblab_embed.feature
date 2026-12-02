@filter @filter_dblab @javascript
Feature: Render an embedded DBLab SQLite sandbox in a Moodle page
  In order to practise SQLite queries in the browser
  As a student
  I need embedded DBLab containers to render an interactive SQL workspace

  Background:
    Given the following "courses" exist:
      | fullname | shortname |
      | SQL 101  | SQL101    |
    And the following "users" exist:
      | username | firstname | lastname | email               |
      | student1 | Ana       | Test     | student1@example.rs |
    And the following "course enrolments" exist:
      | user     | course | role    |
      | student1 | SQL101 | student |
    And the "dblab" filter is "on"
    And the following "activities" exist:
      | activity | course | name       | content                                                                               |
      | page     | SQL101 | SQL lesson | <div class="dblab-embed" data-dblab='{"dataset":"skola","starterSql":"SELECT 1;"}'></div> |

  Scenario: Student opens a page with an embedded DBLab workspace and runs SQL
    Given I log in as "student1"
    And I am on "SQL 101" course homepage
    When I follow "SQL lesson"
    Then ".dblab-workspace" "css_element" should exist
    And I should see "Run SQL"
