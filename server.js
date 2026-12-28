const { sequelize, User } = require('./db');
const express = require('express');
const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const flash = require('connect-flash');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { UniqueConstraintError } = require('sequelize');
const { formatDistanceToNow } = require('date-fns');
const { sendVerification } = require('./mail');

const app = express();
app.set('view engine', 'ejs');
app.set('trust proxy', 1);
app.use(express.static('public'));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  store: new PgStore({ conString: process.env.DATABASE_URL, createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 86400000 },
}));
app.use(flash());
app.use((req, res, next) => {
  res.locals.messages = { success: req.flash('success'), danger: req.flash('danger') };
  res.locals.me = null;
  next();
});

// note: shows a status message on the next page
function notify(req, res, type, text, to) {
  req.flash(type, text);
  res.redirect(to);
}

// note: starts a fresh session for the user and remembers the login time
async function signIn(req, user) {
  await user.update({ lastLoginAt: new Date() });
  await new Promise((ok, fail) => req.session.regenerate(e => (e ? fail(e) : ok())));
  req.session.userId = user.id;
}

app.get('/login', (req, res) => res.render('auth', { register: false }));
app.get('/register', (req, res) => res.render('auth', { register: true }));

app.post('/register', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !email || !password) {
    return notify(req, res, 'danger', 'Name, e-mail and password are required.', '/register');
  }
  try {
    const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 10) });
    await signIn(req, user);
    // important: not awaited, so the e-mail is sent asynchronously
    sendVerification(user).catch(e => console.error('Mail error:', e.message));
    notify(req, res, 'success', 'Registration successful. A confirmation e-mail is on its way.', '/users');
  } catch (e) {
    // nota bene: THIS catches the unique index violation from the database
    if (e instanceof UniqueConstraintError) {
      return notify(req, res, 'danger', 'This e-mail is already registered.', '/register');
    }
    throw e;
  }
});

app.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ where: { email } });
  const valid = user && await bcrypt.compare(String(req.body.password || ''), user.passwordHash);
  if (!valid) return notify(req, res, 'danger', 'Wrong e-mail or password.', '/login');
  if (user.blocked) return notify(req, res, 'danger', 'Your account is blocked.', '/login');
  await signIn(req, user);
  res.redirect('/users');
});

app.get('/verify/:token', async (req, res) => {
  try {
    const { id } = jwt.verify(req.params.token, process.env.SESSION_SECRET);
    // note: only "verified" changes, so a blocked user stays blocked
    const [count] = await User.update({ verified: true }, { where: { id } });
    if (!count) return notify(req, res, 'danger', 'This account no longer exists.', '/login');
    notify(req, res, 'success', 'E-mail confirmed.', req.session.userId ? '/users' : '/login');
  } catch (e) {
    if (!(e instanceof jwt.JsonWebTokenError)) throw e;
    notify(req, res, 'danger', 'The confirmation link is invalid or expired.', '/login');
  }
});

// important: every route below first checks that the user exists and is not blocked
app.use(async (req, res, next) => {
  const user = req.session.userId && await User.findByPk(req.session.userId);
  if (user && !user.blocked) {
    res.locals.me = user;
    return next();
  }
  const reason = !req.session.userId ? 'Please sign in.'
    : user ? 'Your account is blocked.' : 'Your account was deleted.';
  req.session.regenerate(e => (e ? next(e) : notify(req, res, 'danger', reason, '/login')));
});

app.get('/', (req, res) => res.redirect('/users'));

app.get('/users', async (req, res) => {
  const users = await User.findAll({ order: [['lastLoginAt', 'DESC NULLS LAST']] });
  res.render('users', { users, ago: formatDistanceToNow });
});

app.post('/logout', (req, res, next) => {
  req.session.destroy(e => (e ? next(e) : res.redirect('/login')));
});

// note: one handler factory for all toolbar actions on selected users
const bulk = (verb, run) => async (req, res) => {
  const id = [].concat(req.body.ids || []);
  if (!id.length) return notify(req, res, 'danger', 'Select at least one user.', '/users');
  const result = await run({ where: { id } });
  const count = Array.isArray(result) ? result[0] : result;
  notify(req, res, 'success', `${verb}: ${count} user(s).`, '/users');
};

app.post('/users/block', bulk('Blocked', o => User.update({ blocked: true }, o)));
app.post('/users/unblock', bulk('Unblocked', o => User.update({ blocked: false }, o)));
app.post('/users/delete', bulk('Deleted', o => User.destroy(o)));

app.post('/users/delete-unverified', async (req, res) => {
  const count = await User.destroy({ where: { verified: false, blocked: false } });
  notify(req, res, 'success', `Deleted unverified: ${count} user(s).`, '/users');
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Something went wrong. Please go back and try again.');
});

sequelize.sync()
  .then(() => app.listen(process.env.PORT || 3000, () => console.log('App is running')))
  .catch(e => { console.error('Database error:', e.message); process.exit(1); });