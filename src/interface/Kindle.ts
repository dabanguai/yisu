export const KINDLE_MAX_FILES = 25;
export const KINDLE_MAX_BYTES = 50_000_000;
export const KINDLE_EXTENSIONS = [
  'epub',
  'pdf',
  'txt',
  'rtf',
  'html',
  'htm',
  'jpg',
  'jpeg',
  'gif',
  'png',
  'bmp',
];

export interface KindleStatus {
  configured: boolean;
  sender: string;
  maxFiles: number;
  maxTotalBytes: number;
  configurationError: string;
}

export interface SendKindle {
  email: string;
  files: { name: string; data: Uint8Array }[];
}

export interface KindleAPI {
  history: (page: number) => Promise<KindleTransferPage>;
  status: () => Promise<KindleStatus>;
  send: (input: SendKindle) => Promise<void>;
}

export interface KindleTransferPage {
  items: {
    id: number;
    sender: string;
    recipient: string;
    files: { name: string; size: number }[];
    status: 'submitted' | 'failed' | 'unconfirmed';
    error: string;
    createdAt: string;
  }[];
  total: number;
}

export function isKindleEmail(value: string) {
  return value.length <= 254 && /^[\w.!#$%&'*+/=?^`{|}~-]+@(?:free\.)?kindle\.com$/i.test(value);
}

export function kindleFilesError(files: { name: string; size: number }[], maxBytes: number) {
  if (!files.length || files.length > KINDLE_MAX_FILES)
    return `每次请选择 1～${KINDLE_MAX_FILES} 个文件`;
  for (const file of files) {
    if (!KINDLE_EXTENSIONS.includes(file.name.split('.').pop()?.toLowerCase() || ''))
      return `${file.name}：不支持此格式，请选择 EPUB、PDF、TXT 等支持的文件`;
    if (!file.size) return `${file.name}：文件为空`;
    if (file.size >= KINDLE_MAX_BYTES) return `${file.name}：单个文件必须小于 50 MB`;
  }
  if (files.reduce((sum, file) => sum + file.size, 0) > maxBytes)
    return `附件总大小不得超过 ${maxBytes / 1_000_000} MB，请移除部分文件后分批发送`;
  return '';
}
