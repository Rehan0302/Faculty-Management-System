
# FACULTY MANAGEMENT SYSTEM (FMS)
# API DOCUMENTATION

## 1. Project Overview

The Faculty Management System (FMS) is a web-based application designed to manage faculty information, departments, courses, timetables, leave requests and other academic activities.

## 2. Technologies Used

- Frontend: React and TypeScript
- Backend Services: Supabase
- Database: PostgreSQL
- Authentication: Supabase Authentication
- Database Operations: Supabase Client

## 3. APIs and Services Used

### 3.1 Authentication API
Purpose:
- User registration
- User login
- User authentication
- Session management

### 3.2 Faculty Management
Purpose:
- Retrieve faculty information
- Manage faculty records
- Display faculty details

### 3.3 Department Management
Purpose:
- Retrieve department details
- Manage department information

### 3.4 Course Management
Purpose:
- Retrieve and manage course information

### 3.5 Timetable Management
Purpose:
- Access timetable information
- Display faculty schedules

### 3.6 Leave Management
Purpose:
- Submit leave requests
- Review leave requests
- Cancel pending leave requests

### 3.7 Supabase Storage
Purpose:
- Store and retrieve project documents and uploaded files, where configured.

## 4. Database RPC Functions

The project includes the following database functions:

| Function | Purpose |
|---|---|
| apply_leave() | Submit a leave request |
| review_leave() | Approve or reject leave |
| cancel_leave() | Cancel a pending leave request |
| submit_self_assessment() | Submit self-assessment |
| init_leave_balances() | Initialize leave balances |
| has_role() | Check user roles |

## 5. API Communication

The application communicates with Supabase using its client library.

Typical operations include:
- SELECT – Retrieve records
- INSERT – Add records
- UPDATE – Modify records
- DELETE – Remove records
- RPC – Execute database functions

## 6. Security

- Authentication is handled through Supabase.
- Role-based access control is used.
- Database access is protected using configured security policies.
- Secret keys and environment credentials must not be exposed publicly.

## 7. Conclusion

The Faculty Management System uses Supabase services and database functions to support its faculty management operations.
