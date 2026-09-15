# TV Corporativa — Digital Signage & Content Management

Full-stack web platform for centralized management and distribution of corporate content across TVs and display devices.

The project combines a React-based administrative interface with a Node.js/Express API and MySQL persistence, supporting device management, media organization, templates, scheduling and access control.

## Overview

The platform was designed to centralize corporate communication workflows and reduce the operational effort required to manage content across multiple TVs, units and departments.

Main domains implemented in the project include:

- Authentication and user access
- TV/device management
- Units and departments
- Device groups
- Media management
- Templates
- Content scheduling
- Timeline-based programming
- Administrative workflows

## Architecture

```text
┌──────────────────────┐
│   React / Vite UI    │
│  Administrative App  │
└──────────┬───────────┘
           │ REST API
           ▼
┌──────────────────────┐
│   Node.js / Express  │
│      Backend API     │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│        MySQL         │
│   Application Data   │
└──────────────────────┘
```

The repository is organized into independent frontend and backend applications:

```text
.
├── backend/
│   └── src/
│       ├── config/
│       ├── middlewares/
│       ├── routes/
│       ├── utils/
│       ├── app.js
│       └── server.js
└── frontend/
    └── src/
        ├── components/
        ├── layouts/
        ├── pages/
        ├── routes/
        ├── services/
        └── styles/
```

## Backend

The backend exposes REST endpoints for the main application domains.

Current route modules include:

- `auth` — authentication flows
- `users` — user management
- `tvs` — TV/device operations
- `unidades` — business units
- `departamentos` — departments
- `grupos` — device groups
- `midias` — media management
- `templates` — layout/template management
- `programacao` — content programming
- `programacaoTimeline` — timeline scheduling

### Backend technologies

- Node.js
- Express 5
- MySQL2
- JSON Web Token (JWT)
- bcrypt / bcryptjs
- dotenv
- CORS

## Frontend

The frontend is a React application built with Vite and organized around reusable components, layouts, pages, routes and service modules.

### Frontend technologies

- React 19
- Vite
- TypeScript toolchain
- React Router
- Leaflet / React Leaflet
- React RND
- ESLint

## Core capabilities

### Device management

Manage TVs and display devices from a centralized administrative application.

### Organizational targeting

Organize content and devices by units, departments and logical groups.

### Media and templates

Support workflows for media assets and reusable visual templates.

### Scheduling

Create programming rules and timeline-based content distribution flows.

### Authentication and access control

Backend authentication uses JWT-based flows together with password hashing.

## Local development

### Requirements

- Node.js 20+ recommended
- npm
- MySQL

### Backend

```bash
cd backend
npm install
node src/server.js
```

Create a local `.env` with the environment variables required by your database, authentication and server configuration.

> Never commit production credentials or sensitive environment values to source control.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

By default, Vite will start the frontend development server and the application can communicate with the backend REST API according to the configured environment.

## Project goals

This project demonstrates practical experience with:

- Full-stack web development
- REST API design
- Authentication and authorization
- Relational database integration
- Frontend routing and component architecture
- Device-oriented business rules
- Scheduling and operational workflows
- Modular project organization

## Status

Active development / portfolio project.

The repository represents an evolving implementation and may contain modules that are still being refined.

## Author

**Roger Schneider**  
Software Developer | AI Solutions

[LinkedIn](https://www.linkedin.com/in/roger-schneider-dev/) · [GitHub Profile](https://github.com/Schneider-Roger)
