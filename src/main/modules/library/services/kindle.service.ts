import type { KindleStatus, SendKindle } from '../../../../interface/Kindle';
import { Buffer } from 'node:buffer';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createTransport } from 'nodemailer';
import { Repository } from 'typeorm';
import { KINDLE_MAX_BYTES, KINDLE_MAX_FILES } from '../../../../interface/Kindle';
import { KindleTransferEntity } from '../entities/kindle-transfer.entity';

@Injectable()
export class KindleService {
  private sending = false;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(KindleTransferEntity)
    private readonly transfers: Repository<KindleTransferEntity>,
  ) {}

  async history(page: number) {
    const [items, total] = await this.transfers.findAndCount({
      order: { id: 'DESC' },
      skip: (page - 1) * 20,

      take: 20,
    });
    return { items, total };
  }

  status(): KindleStatus {
    const smtp = this.smtpSettings();
    let configurationError = '';
    if (!smtp.host || !smtp.user || !smtp.pass) {
      configurationError =
        '请在本机 .env.local 中配置发件邮箱，填写方式见 .env.kindle.example，保存后重启应用。';
    } else if (!/^[^\s@<>]+@[^\s<>@][^\s.<>@]*\.[^\s<>@]+$/.test(smtp.user)) {
      configurationError = 'KINDLE_SMTP_USER 必须填写完整的发件邮箱地址。';
    } else if (!Number.isInteger(smtp.port) || smtp.port < 1 || smtp.port > 65535) {
      configurationError = 'KINDLE_SMTP_PORT 必须为有效端口。';
    } else if (!Number.isFinite(smtp.maxMessageMB) || smtp.maxMessageMB < 2) {
      configurationError = 'KINDLE_SMTP_MAX_MESSAGE_MB 必须为不小于 2 的邮件大小上限。';
    }
    // Base64 换行后约为原始附件的 1.37 倍，另留出正文和邮件头空间。
    const maxTotalBytes = Number.isFinite(smtp.maxMessageMB)
      ? Math.max(
          0,
          Math.min(KINDLE_MAX_BYTES, Math.floor((smtp.maxMessageMB - 0.25) / 1.37) * 1_000_000),
        )
      : 0;
    return {
      configured: !configurationError,
      sender: smtp.user,
      maxFiles: KINDLE_MAX_FILES,
      maxTotalBytes,
      configurationError,
    };
  }

  async send(input: SendKindle): Promise<void> {
    const status = this.status();
    if (!status.configured) throw new Error(status.configurationError);
    if (this.sending) throw new Error('邮件正在发送，请等待本次发送完成');
    this.sending = true;
    let record: KindleTransferEntity;
    let smtpStarted = false;
    let submitted = false;
    try {
      // 先记录待确认状态；进程退出或 SMTP 超时都不能视作确定未发送。
      record = await this.transfers.save(
        this.transfers.create({
          sender: status.sender,

          recipient: input.email,
          files: input.files.map((file) => ({ name: file.name, size: file.data.byteLength })),
          status: 'unconfirmed',

          error: '',
        }),
      );
      const smtp = this.smtpSettings();
      const message = await createTransport({
        streamTransport: true,
        buffer: true,
        newline: 'windows',
      }).sendMail({
        from: smtp.user,
        to: input.email,
        subject: 'Send to Kindle · Yisu',
        text: '通过 Yisu 发送的个人文档。',
        attachments: input.files.map((file) => ({
          filename: file.name,
          content: Buffer.from(file.data),
        })),
        disableFileAccess: true,
        disableUrlAccess: true,
      });
      const raw = message.message as Buffer;
      if (raw.length > smtp.maxMessageMB * 1_000_000)
        throw new Error('编码后的邮件超过发件邮箱上限，请移除部分文件后分批发送');
      const transport = createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.port === 465,
        requireTLS: smtp.port !== 465,
        auth: { user: smtp.user, pass: smtp.pass },
      });
      try {
        smtpStarted = true;
        const result = await transport.sendMail({
          envelope: { from: smtp.user, to: [input.email] },
          raw,
        });
        if (!result.accepted?.length) throw new Error('邮件未被接收');
        submitted = true;
      } catch (error) {
        if (error.code === 'EAUTH') {
          smtpStarted = false;
          throw new Error('发件邮箱认证失败，请检查 SMTP 账号和授权码');
        }
        throw new Error(
          '邮件发送未确认，请先检查发件邮箱记录，确认未发送后再重试；同时检查网络、SMTP 配置和附件限制',
        );
      } finally {
        transport.close();
      }
      await this.transfers.update(record.id, { status: 'submitted' });
    } catch (error) {
      if (submitted) throw new Error('邮件已提交，但传输记录更新失败，请勿重复发送');
      if (record) {
        await this.transfers.update(record.id, {
          status: smtpStarted ? 'unconfirmed' : 'failed',

          error: error.message,
        });
      }
      throw error;
    } finally {
      this.sending = false;
    }
  }

  private smtpSettings() {
    return {
      host: this.config.get<string>('KINDLE_SMTP_HOST')?.trim() || '',
      port: Number(this.config.get<string>('KINDLE_SMTP_PORT') || 465),
      user: this.config.get<string>('KINDLE_SMTP_USER')?.trim() || '',
      pass: this.config.get<string>('KINDLE_SMTP_PASSWORD') || '',
      maxMessageMB: Number(this.config.get<string>('KINDLE_SMTP_MAX_MESSAGE_MB') || 25),
    };
  }
}
