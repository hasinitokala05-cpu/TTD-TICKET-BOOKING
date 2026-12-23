# DarshanEase — TTD Ticket Booking Portal

A full-stack web application designed to streamline temple darshan discovery and ticket booking workflows. Built with a decoupled React/Vite frontend and Node.js/TypeScript backend connected to MongoDB Atlas.

---

## Tech Stack

- **Frontend:** React, Vite, HTML, CSS
- **Backend:** Node.js, TypeScript, Prisma
- **Database:** MongoDB Atlas
- **Tooling & DevOps:** Docker Compose, Git, GitHub

---

## Project Structure

```text
TTD-BOOKING/
├── frontend/               # Client-side React + Vite application
│   └── public/images/      # Temple imagery and manifest.json
├── backend/                # REST API server (Node.js + TypeScript)
│   ├── data/temples.json   # Temple dataset
│   ├── prisma/schema.prisma # Database schema
│   └── .env.example        # Environment variable template
├── scripts/                # Utility scripts for fetching temple imagery
│   ├── fetch-images.mjs
│   └── fetch-missing-images.mjs
├── docs/
│   └── PROJECT_AUDIT.md    # Project audit and documentation
├── backup/                 # Archived HTML prototypes
├── docker-compose.yml      # Container orchestration config
└── .gitignore
