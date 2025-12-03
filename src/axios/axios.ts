import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import axios from 'axios';

function createInstance() {
  return axios.create({
    baseURL: 'http://localhost:3000',
  });
}

/** 创建请求方法 */
// todo: 携带token校验
function createRequest(instance: AxiosInstance) {
  return <T>(config: AxiosRequestConfig): Promise<T> => {
    const defaultConfig: AxiosRequestConfig = {
      // 接口地址
      baseURL: 'http://localhost:3000',
      // 请求头
      headers: {
        'Content-Type': 'application/json',
      },
      // 请求体
      data: {},
      // 请求超时
      timeout: 60 * 1000, // 60秒
      // 跨域请求时是否携带 Cookies
      withCredentials: false,
    };
    // 将默认配置 defaultConfig 和传入的自定义配置 config 进行合并成为 mergeConfig
    const mergeConfig = { ...defaultConfig, ...config };
    return instance(mergeConfig);
  };
}
/** 用于请求的实例 */
const instance = createInstance();
/** 用于请求的方法 */
export const request = createRequest(instance);
