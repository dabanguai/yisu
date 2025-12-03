/**
 * 应用主服务
 * 提供核心业务逻辑
 */
import { Injectable } from '@nestjs/common';
import { TimeService } from '../../shared/time.service';

@Injectable()
export class AppService {
  constructor(private readonly timeService: TimeService) {}

  /**
   * 获取当前时间
   * @returns 当前时间的格式化字符串
   */
  getTime(): string {
    return this.timeService.getCurrentTime();
  }
}
