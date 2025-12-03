/**
 * 时间相关的共享服务
 * 提供时间获取和格式化功能
 */
export class TimeService {
  /**
   * 获取当前时间的格式化字符串
   * @returns 格式化的时间字符串
   */
  getCurrentTime(): string {
    return new Date().toLocaleString();
  }
}
