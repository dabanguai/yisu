import { ElectronModule } from '@doubleshot/nest-electron';
import { Module } from '@nestjs/common';
/**
 * 应用根模块
 * 配置并注册所有服务和控制器
 */
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import config from '../../../configs';
import { createMainWindow } from '../../electron/window.config';
import { TimeService } from '../../shared/time.service';
import { BookModule } from '../book/book.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: ['.env.development', '.env.production', '.env'],
      isGlobal: true, // 👈 全局模块，其他模块可以直接使用
      load: [...config],
    }),
    ElectronModule.registerAsync({
      useFactory: async () => {
        // 使用集中的窗口配置创建窗口
        const win = createMainWindow();
        return { win };
      },
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const dbConfig = await configService.get('db');

        // 如果数据库配置不完整，使用默认值
        return {
          ...dbConfig,
          host: dbConfig.host || 'localhost',
          port: dbConfig.port || 3306,
          username: dbConfig.username || 'root',
          password: dbConfig.password || '',
          database: dbConfig.database || 'yi_su',
          retryAttempts: 3,
          retryDelay: 3000,
          // 即使连接失败也不阻止应用启动
          keepConnectionAlive: true,
        };
      },
    }),
    MongooseModule.forRoot('mongodb://localhost/yi_su', {
      // 即使 MongoDB 连接失败也要继续启动应用
      retryAttempts: 3,
      retryDelay: 3000,
    }),
    BookModule,
  ],
  controllers: [AppController],
  providers: [AppService, TimeService],
})
export class AppModule {}
