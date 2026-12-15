# Software Requirements Specification: Studio & Court Booking System

## 1. Purpose
Let members book studios and courts online by the hour, and let staff and administrators manage facilities, bookings and users.

## 2. Users and roles
| Role | Description |
|---|---|
| User (member) | Registers, browses, books/cancels own slots, reviews studios, receives notifications |
| Staff | Runs daily operations: sees all bookings, cancels on behalf of members, manages studios, views the dashboard |
| Admin | Staff rights plus user/role management, category/amenity management, studio deletion |

## 3. Functional requirements
- FR1 Register, log in, log out; sessions renew automatically (refresh-token rotation).
- FR2 Browse studios with search, category and price filters, sorting and pagination.
- FR3 View a studio's details, amenities, rating and reviews.
- FR4 See free/booked hourly slots (09:00-21:00) for a date, updated live.
- FR5 Create a booking; the system must never allow two confirmed bookings for the same slot.
- FR6 Users cancel their own future bookings; staff/admin can cancel any.
- FR7 Users review a studio after using it (one review per studio, 1-5 stars).
- FR8 In-app real-time notifications (new booking, cancellation, reminder).
- FR9 Automatic reminder (in-app + email) for bookings starting within 24 hours.
- FR10 Staff/admin dashboard with aggregated metrics and charts.
- FR11 Staff/admin filter, paginate and export bookings (CSV).
- FR12 Staff/admin create/edit studios and upload an image; admin deletes studios.
- FR13 Admin changes user roles and enables/disables accounts.

## 4. Non-functional requirements
- NFR1 Security: hashed passwords, JWT + refresh rotation, RBAC on the server, rate limiting, input validation/sanitisation, CORS allow-list, no secrets in Git.
- NFR2 Responsive (375 / 768 / 1440 px) and accessible (WCAG 2.1 AA: labels, contrast, keyboard use, focus styles, live regions).
- NFR3 Availability: public HTTPS deployment with health check `/api/health`.
- NFR4 Maintainability: modular code, automated tests (39), CI/CD, OpenAPI docs.
- NFR5 Integrity: unique indexes, schema validation, migrations, seed data.

## 5. Constraints
Stack: React, Node/Express, MongoDB, Socket.IO. Hosting: Render + MongoDB Atlas.

## 6. Key use cases
**UC1 Book a slot:** user selects studio → date → slot → confirms. Alternate: slot taken (409) → user picks another.
**UC2 Cancel booking:** user (own) or staff (any) cancels → slot freed → other party notified.
**UC3 Monitor operations:** staff opens dashboard → filters bookings → exports CSV.
