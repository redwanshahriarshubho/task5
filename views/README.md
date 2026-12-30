# Task 5: User Management App

A web app with registration, authentication, e-mail confirmation and a user management table.

## Features
- Sign up and sign in (any non-empty password)
- E-mail confirmation link, sent asynchronously
- User table sorted by last login time
- Multiple selection with checkboxes
- Toolbar: Block, Unblock, Delete, Delete unverified
- Blocked or deleted users are redirected to the login page
- E-mail uniqueness guaranteed by a unique index in the database

## Tech stack
Node.js, Express, EJS, Bootstrap 5, Sequelize, PostgreSQL (Neon), Nodemailer

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in your values.
4. Run `npm start` and open http://localhost:3000.

## Unique index
Declared in `db.js` as `users_email_unique_idx`. The duplicate e-mail error is handled in the `/register` route in `server.js`.
