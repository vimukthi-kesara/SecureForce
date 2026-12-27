# SecureForce - Testing and Validation

**Project:** Staff and Rota Automation System  
**Client:** SST Security Service (Pvt) Ltd.  
**Course:** EER4189  
**Last Updated:** 27 December 2026

## 1. Introduction

This document describes the functional testing and validation carried out for the SecureForce system.

Testing was performed manually using the Android mobile application, the web application, the backend API, and the connected PostgreSQL database.

The purpose was to check that important system functions work correctly and that information submitted through the applications is handled by the backend and database.

## 2. Testing Approach

Manual functional testing was used to verify the main user workflows.

The following system components were included:

- Android mobile application used by security guards.
- Web application used for administrative operations.
- Backend REST API.
- Supabase PostgreSQL database.
- Local SQLite storage used for offline attendance event handling.

The tests focused on authentication, attendance, emergency alerts, incident reporting, and web application functionality.

## 3. Functional Test Results

| Test ID | Test Scenario | Expected Result | Observed Result | Status |
|---|---|---|---|---|
| AUTH-01 | System administrator login | Administrator can log in successfully. | Administrator login was tested successfully. | Passed |
| AUTH-02 | Security guard login | A valid guard account can access the mobile application. | Guard login and access to the mobile application were verified. | Passed |
| ATT-01 | GPS distance verification | The application checks the distance between the current location and the assigned site. | The application displayed that the test location was 53,534 metres from the assigned site, which was outside the configured 1,000-metre geofence. | Passed |
| ATT-02 | Offline attendance event storage | Attendance events should remain available when stored locally, including after restarting the application. | Two queued attendance events (check-in and check-out) remained visible after the application was reopened. Successful server synchronization was not confirmed in this test. | Partially Verified |
| SOS-01 | Emergency SOS submission | An SOS alert submitted through the mobile application should appear in the web application. | The submitted emergency alert appeared in the web application's Emergency Alerts section. | Passed |
| SOS-02 | Emergency alert acknowledgement | An administrator's acknowledgement should be reflected in the mobile application. | The acknowledgement was verified on the mobile application. | Passed |
| INC-01 | Incident report submission | An incident submitted through the mobile application should be stored and displayed to administrators. | The submitted incident was saved in the database and displayed in the web application's Incident Reports section. | Passed |
| WEB-01 | Web application build | The frontend project should compile successfully. | The `npm.cmd run build` command completed successfully after the Incident Reports page was added. | Passed |
| WEB-02 | Live Incident Reports page | The deployed web application should display submitted incident reports. | The Incident Reports page and submitted test record were verified on the live web application. | Passed |

## 4. Incident Reporting Validation

An incident report was submitted using the Android application.

The submitted record was checked in the Supabase PostgreSQL database, in the `public.incident_reports` table.

The same record was then viewed through the Incident Reports page in the web application.

The page displayed the available incident information, including:

- Reporting user.
- Incident category.
- Incident description.
- Date and time.
- GPS location through a map link.
- Submission status.

This confirmed that incident information could be submitted through the mobile application, stored in the database, and retrieved by the administrative web application.

## 5. Emergency Alert Validation

The emergency alert workflow was tested using a guard account and the administrative web application.

An SOS alert submitted through the mobile application appeared in the Emergency Alerts section of the web application. The administrator acknowledgement was also reflected in the mobile application.

This validated the tested SOS submission and acknowledgement workflow. External SMS or push notification delivery was not verified as part of this test.

## 6. Limitations and Further Testing

The testing performed was mainly manual and focused on the implemented application workflows.

The following areas require further verification:

- Successful synchronization of queued offline attendance events with the backend.
- Additional testing with different user roles and multiple accounts.
- Testing under different network conditions and device configurations.
- Further validation of all administrative reports and payroll calculations.
- Automated testing and performance testing.

A partially verified result should not be treated as a fully passed test.

## 7. Conclusion

The manual tests confirmed that important SecureForce functions, including user login, GPS distance verification, emergency alert submission and acknowledgement, and incident reporting, worked during the recorded tests.

The incident reporting workflow was also verified from mobile submission through database storage to administrative display in the live web application.

Further testing is recommended for offline synchronization, performance, and additional usage scenarios.

