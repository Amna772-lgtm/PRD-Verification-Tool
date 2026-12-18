# ClassAlert PRD

Version 1.2. Owner: Product Manager, Student Services. Target release: 1 March 2027.

## 1. Problem Statement

Undergraduate students at City University miss classes because room and time changes reach them late or not at all. Changes are announced by email, on paper notice boards and in unofficial WhatsApp groups, and no channel is complete.

Evidence, from our October 2026 research:

- In a survey of 412 undergraduates, 63% had gone to the wrong room or a cancelled class at least once this semester.
- The student help desk logged 1,140 "where is my class" calls in September 2026, 38% of all its calls.
- In 14 interviews, 11 students said they check email less than once a day.

The existing student portal shows the timetable but sends no alerts, and its data is refreshed only once a week.

## 2. Business Objectives

- **O1:** Reduce "where is my class" help desk calls from 1,140 per month to 570 per month by 30 June 2027. This saves an estimated 95 staff hours per month.
- **O2:** Reduce the share of students who report missing a class because of an unseen change from 63% to 30% in the June 2027 survey.

## 3. Target Personas

- **Sana, undergraduate student.** Takes five courses, commutes 50 minutes and relies on her phone. Needs to know about a change before she leaves home.
- **Bilal, department timetable officer.** Makes about 20 changes a week. Needs to announce a change once and know that it was delivered.

## 4. User Stories

**S1. Receive a change alert (O1, O2).** As a student, I want an alert when my class is moved or cancelled, so that I do not travel to the wrong place.

- Given I am enrolled in a class, when an officer publishes a change to it, then I receive a push notification within 2 minutes in 95% of cases.
- Given my phone is offline, when it reconnects within 24 hours, then the alert is delivered if the class has not yet started.
- Given push notifications are switched off on my phone, when a change is published, then I receive an email instead.

**S2. See today's classes (O2).** As a student, I want to see today's classes with their current rooms, so that I can check before I leave.

- Given I have classes today, when I open the app, then they are listed in time order with the room, and changed classes are marked "Changed".
- Given I have no classes today, when I open the app, then I see "No classes today" and the date of my next class.
- Given there is no connection, when I open the app, then I see the last saved timetable with the time it was updated.

**S3. Publish a change (O1).** As a timetable officer, I want to publish a room or time change once, so that all enrolled students are told.

- Given I select a class, when I enter a new room or time and confirm, then the change is saved and alerts are queued within 10 seconds.
- Given the new room is already booked, when I confirm, then the change is blocked and the conflicting class is shown.
- Given I published a wrong change, when I select Undo within 10 minutes, then the original details are restored and a correction alert is sent.

**S4. Check delivery (O1).** As a timetable officer, I want to see how many students received an alert, so that I can follow up when delivery is low.

- Given I published a change, when I open it, then I see the number of enrolled students and the number of alerts delivered.
- Given delivery is below 90% after 30 minutes, when I open the change, then a "Resend" button is available.

**S5. First sign-in (O2).** As a student, I want to sign in with my university account, so that my timetable appears without manual entry.

- Given a valid university account, when I sign in, then my enrolled classes appear within 5 seconds.
- Given I have no enrolled classes, when I sign in, then I see "No classes found" and the registrar's contact details.
- Given I forgot my password, when I select "Forgot password", then the university reset page opens.

## 5. Functional Scope (MVP)

| Feature | Story | Solves |
|---|---|---|
| F1. Change alerts by push, with email as the backup | S1 | Changes reach students late |
| F2. Today's timetable, with an offline copy | S2 | No single reliable source |
| F3. Officer web form to publish and undo a change | S3 | Officers announce in three places |
| F4. Delivery report | S4 | Officers cannot tell who was told |
| F5. University single sign-on | S5 | Students need their own classes |

Non-functional requirements: the app supports Android 12 and later and iOS 17 and later. It handles 12,000 enrolled students and 6,000 alerts in 2 minutes. It meets WCAG 2.1 AA.

## 6. Out of Scope

- Chat or messaging between students and staff
- Assignment deadlines and grades, which stay in the learning management system
- Attendance tracking
- Postgraduate and evening programmes, to be reviewed after June 2027

## 7. Success Metrics

| Metric | Baseline | Target | Deadline | Source |
|---|---|---|---|---|
| "Where is my class" calls per month (O1) | 1,140 | 570 | 30 June 2027 | Help desk system |
| Students who missed a class because of an unseen change (O2) | 63% | 30% | June 2027 survey | Student survey |
| Alerts delivered within 2 minutes (O2) | None, new service | 95% | From 1 March 2027 | App logs |
| Enrolled undergraduates signed in at least once a week (O2) | 0 | 7,200 of 12,000 | 30 April 2027 | App analytics |

## 8. Dependencies

| Dependency | Owner | Needed by |
|---|---|---|
| Read access to the timetable database, refreshed every minute | IT Services, agreed 12 November 2026 | 11 January 2027 |
| Single sign-on configuration | IT Security | 18 January 2027 |
| App store accounts | Student Services, already active | Done |
| Privacy review | Data Protection Officer | 1 February 2027 |

## 9. Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Timetable database access is late | Medium | High | Use a nightly export for the pilot. Decision on 18 January 2027 |
| Officers keep using WhatsApp | Medium | High | Train all 9 officers in January. Department heads confirm one official channel |
| Students switch off notifications | Medium | Medium | Email backup. Explain the benefit before asking permission |
| A wrong change is sent | Low | High | Confirmation step and 10-minute undo |

## 10. Rollout Plan

The team is three developers, one designer and one tester, working from 4 January 2027.

1. **Build and test, 4 January to 5 February:** F1 to F5.
2. **Pilot, 8 to 26 February:** Computer Science department, 900 students and one officer. Continue if at least 95% of alerts arrive within 2 minutes and there are no open critical defects.
3. **Full release, 1 March:** all 12,000 undergraduates.

Rollback: alerts can be switched off from the admin console within 5 minutes, and officers return to email announcements. The help desk is told by the on-call developer. Support is provided by the Student Services help desk on weekdays from 8:00 to 18:00.
