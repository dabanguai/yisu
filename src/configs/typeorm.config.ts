import * as path from 'node:path';
import { registerAs } from '@nestjs/config';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

export default registerAs('db', () => ({
  type: 'mysql', // 数据库类型
  host: process.env.DB_HOST, // 数据库地址
  port: parseInt(process.env.DB_PORT || '3306'), // 数据库端口
  username: process.env.DB_USERNAME, // 数据库用户名
  password: process.env.DB_PASSWORD, // 数据库密码
  database: process.env.DB_NAME, // 数据库名称
  charset: process.env.DB_CHARSET, // 数据库编码
  // timezone: process.env.MYSQL_TIMEZONE, // 时区
  entities: [path.join(__dirname, '/../**/*.mysql-entity{.ts,.js}')], // 实体文件路径
  autoLoadEntities: true, // 是否自动加载实体文件
  synchronize: false, // 是否自动同步数据库表结构
  logging: process.env.NODE_ENV === 'development',
  logger: 'advanced-console',
  namingStrategy: new SnakeNamingStrategy(), // 命名策略
  uuidExtension: 'uuid-ossp',
}));
