# SecureForce - Implementation and Deployment

**Project:** Staff and Rota Automation System  
**Client:** SST Security Service (Pvt) Ltd.  
**Course:** EER4189  
**Last Updated:** 27 December 2026

## 1. Introduction

SecureForce is a Staff and Rota Automation System developed to improve the management of security staff, work schedules, attendance, payroll information, and operational communication.

The system consists of an Android mobile application for security guards, a web application for administrative users, a backend REST API, and a central PostgreSQL database.

This document describes the main technologies, system structure, implementation, and deployment arrangements.

## 2. Technology Stack

The following technologies are used in the implementation of SecureForce.

| Component | Technology | Purpose |
|---|---|---|
| Mobile application | React Native | Provides mobile functionality for security guards. |
| Mobile development framework | Expo | Supports mobile application development and Android builds. |
| Mobile local database | SQLite | Stores local application data and supports offline attendance event handling. |
| Web application | React and TypeScript | Provides the administrative user interface. |
| Web build tool | Vite | Builds the web application for deployment. |
| Backend | Node.js and Express | Provides the server-side application and REST API. |
| Backend language | TypeScript | Supports structured backend development. |
| Authentication | JSON Web Tokens (JWT) | Supports authenticated access to protected API endpoints. |
| Database | PostgreSQL | Stores central system information. |
| Database hosting | Supabase | Provides the hosted PostgreSQL database. |
| Backend database access | Node.js `pg` package | Connects the backend directly to PostgreSQL. |
| Web and backend hosting | Netlify | Hosts the deployed web application and backend API. |
| Android build service | Expo Application Services (EAS) | Builds Android application packages. |

## 3. System Architecture

SecureForce follows a client-server architecture.

The mobile and web applications communicate with the backend through HTTP REST API requests.

The backend processes requests, applies authentication and business logic, and accesses the central PostgreSQL database.

The main architecture consists of the following components:

### 3.1 Mobile Application

The Android application is developed using React Native and Expo.

It provides security guards with mobile access to system functions, including:

- User authentication.
- Shift and schedule information.
- Attendance-related functions.
- GPS location verification.
- Emergency SOS reporting.
- Incident reporting.

SQLite is used for local data storage and offline attendance event handling.

### 3.2 Web Application

The administrative web application is developed using React, TypeScript, and Vite.

It provides a centralized interface for administrative operations, including:

- Dashboard.
- Staff management.
- User account management.
- Rota management and schedules.
- Attendance management.
- Payroll information.
- Reports.
- Notifications.
- Emergency alerts.
- Incident reports.
- System settings.

### 3.3 Backend API

The backend is developed using Node.js, Express, and TypeScript.

It provides REST API endpoints for communication between the applications and the database.

The backend includes functionality for authentication, staff and user management, attendance, rota management, payroll, notifications, emergency alerts, incident reports, and other system operations.

JWT authentication is used to protect authenticated API operations.

The backend accesses PostgreSQL directly through the Node.js `pg` package.

### 3.4 Database

Supabase is used to host the PostgreSQL database.

The database stores the central information required by the system, including staff details, user accounts, rota information, salary profiles, attendance records, notifications, emergency alerts, and incident reports.

The mobile application also uses SQLite for local storage of offline attendance events.

## 4. Main Implementation Areas

### 4.1 Authentication and User Management

The system defines role-based user accounts for:

- System Administrator.
- Site Supervisor.
- Security Guard.

Authentication is handled by the backend API using JWT-based authentication.

### 4.2 Staff and Rota Management

Administrative users can manage staff information and work schedules through the web application.

Rota-related information is stored centrally in the PostgreSQL database.

### 4.3 Attendance and Location Verification

The attendance functionality uses mobile location information to verify the guard's distance from the assigned work location.

The system also includes local SQLite storage for handling attendance events when network connectivity is unavailable.

### 4.4 Emergency Alerts and Incident Reporting

Security guards can submit emergency alerts and incident reports through the mobile application.

The administrative web application provides pages for viewing and managing the submitted information.

Incident reports are stored in PostgreSQL and retrieved through the backend API.

### 4.5 Payroll and Reporting

The web application includes payroll-related and reporting modules to support administrative operations.

## 5. Deployment

The main system components are deployed using the following services.

| Component | Deployment Platform | Address or Details |
|---|---|---|
| Web application | Netlify | https://secureforce-web-app.netlify.app |
| Backend API | Netlify | https://secureforce-1w63.netlify.app |
| Database | Supabase | Hosted PostgreSQL database |
| Android application | Expo EAS | Android APK build |

### 5.1 Web Application Deployment

The React web application is built using Vite and deployed on Netlify.

The deployed application is available at:

https://secureforce-web-app.netlify.app

### 5.2 Backend Deployment

The Node.js and Express backend is deployed on Netlify using a Netlify Function.

The backend API is available at:

https://secureforce-1w63.netlify.app

The backend communicates with the Supabase PostgreSQL database using configured environment variables.

### 5.3 Database Deployment

The PostgreSQL database is hosted through Supabase.

The backend uses database connection settings supplied through environment variables. Database credentials and other secrets are not stored in this documentation.

### 5.4 Android Application Build

The Android mobile application is built using Expo Application Services (EAS).

The project is configured to generate an Android APK for internal testing and installation.

The Android application package identifier is:

`com.sstsecurity.secureforce`

## 6. Configuration and Security

The system uses environment variables to configure database connections and other deployment-specific settings.

Sensitive values, such as database passwords, authentication secrets, and access tokens, must not be committed to the source code repository.

JWT authentication is used to protect authenticated backend operations.

The defined roles are SYSTEM_ADMIN, SITE_SUPERVISOR, and SECURITY_GUARD. The availability of functions varies according to the implemented role workflows.

## 7. Conclusion

SecureForce uses a client-server architecture combining a mobile application, administrative web application, backend REST API, and PostgreSQL database.

The system is deployed using Netlify and Supabase, while Expo EAS is used to build the Android application.

This implementation provides a centralized platform for managing security staff, work schedules, attendance, and related operational information.

