require('dotenv').config();
const { Sequelize, DataTypes } = require('sequelize');
const { v4 } = require('uuid');

const url = process.env.DATABASE_URL;
const sequelize = new Sequelize(url, {
  dialect: 'postgres',
  logging: false,
  dialectOptions: url.includes('sslmode') ? { ssl: true } : {},
});

// note: returns a unique id, used as the primary key
const getUniqIdValue = () => v4();

const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: getUniqIdValue },
  name: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  verified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  blocked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  lastLoginAt: DataTypes.DATE,
}, {
  tableName: 'users',
  // important: the DATABASE guarantees e-mail uniqueness with this index (not the code)
  indexes: [{ name: 'users_email_unique_idx', unique: true, fields: ['email'] }],
});

module.exports = { sequelize, User, getUniqIdValue };