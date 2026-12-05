<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const fromKindle = computed(() => route.query.from === 'kindle');
</script>

<template>
  <article class="library-page kindle-guide">
    <RouterLink class="guide-link" :to="fromKindle ? '/kindle' : '/resources'">
      {{ fromKindle ? '← 返回导入Kindle' : '← 返回找书' }}
    </RouterLink>
    <h1>如何通过邮箱将书籍资源传输kindle</h1>
    <p class="muted">
      下载 EPUB 后，将文件作为邮件附件发送到 Kindle 专属邮箱，即可在联网后同步阅读。
    </p>

    <section aria-labelledby="kindle-address">
      <h2 id="kindle-address">1. 找到这台 Kindle 的专属邮箱</h2>
      <ol>
        <li>在 Kindle 首页点击右上角的三个点，打开菜单。</li>
        <li>进入“设置”，点击“您的帐户”。</li>
        <li>查看帐户信息，找到“发送至 Kindle 电子邮箱”（Send-to-Kindle Email），记下完整地址。</li>
      </ol>
      <p class="muted">
        不同机型和系统版本的名称可能略有不同，也可在“所有设置”中查找“您的帐户”。每台设备的邮箱可能不同，请以目标
        Kindle 显示的地址为准。
      </p>
    </section>

    <section aria-labelledby="approved-sender">
      <h2 id="approved-sender">2. 允许自己的邮箱发送文件</h2>
      <p>
        在浏览器中登录这台 Kindle 绑定的亚马逊帐户，进入“管理您的内容和设备” → “首选项” →
        “个人文档设置”，在“已认可的发件人电子邮箱列表”中添加你准备发送邮件的邮箱。
      </p>
      <p class="muted">
        这里添加的是发件邮箱，例如你的 QQ 邮箱或 Gmail 邮箱。Kindle
        专属邮箱填写在邮件收件人中。页面名称和入口会因帐户地区有所不同；个人文档设置中也可查看
        Kindle 专属邮箱。
      </p>
    </section>

    <section aria-labelledby="send-epub">
      <h2 id="send-epub">3. 将下载的 EPUB 作为附件发送</h2>
      <ol>
        <li>返回找书页面，点击“下载 EPUB”，下载完成后点击“打开所在目录”。</li>
        <li>使用刚刚认可的发件邮箱新建邮件，收件人填写 Kindle 专属邮箱。</li>
        <li>
          添加下载的 .epub 文件作为附件并发送。请附上文件本身，邮件正文中的下载链接无法代替附件。
        </li>
      </ol>
      <p class="muted">
        Kindle 每封邮件最多接收 25 个附件，单个文件须小于 50 MB，附件总大小不超过 50 MB。
        发件邮箱也有大小限制，本应用会按配置的邮件上限预留编码空间，默认允许合计 18 MB。
        建议先发送一本书，确认能够收到后再继续。
      </p>
      <p class="muted">
        可在“导入Kindle”页面填写设备专属邮箱、选择本地文件并直接发送。
        使用应用发送时，请将该页面显示的发件邮箱加入认可列表。 个人 Gmail 的附件上限为 25
        MB，超限转成的网盘链接不能代替 Kindle 邮件附件。
      </p>
    </section>

    <section aria-labelledby="sync-kindle">
      <h2 id="sync-kindle">4. 在 Kindle 上同步并阅读</h2>
      <p>
        让 Kindle 连接
        Wi-Fi，等待文件处理和投递，然后在书库中查看；必要时手动点击“同步”。如果收到亚马逊的验证邮件，按邮件提示确认发送请求。
      </p>
    </section>

    <section aria-labelledby="delivery-help">
      <h2 id="delivery-help">没有收到书籍时</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">检查项</th>
            <th scope="col">处理方式</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">邮箱地址</th>
            <td>核对收件人是否为目标 Kindle 的专属邮箱，发件邮箱是否已加入认可列表。</td>
          </tr>
          <tr>
            <th scope="row">邮件附件</th>
            <td>确认附件已上传完成、格式为 EPUB、总大小不超过 50 MB。</td>
          </tr>
          <tr>
            <th scope="row">验证或退信</th>
            <td>检查发件邮箱的收件箱和垃圾邮件，按亚马逊的验证或错误提示处理。</td>
          </tr>
          <tr>
            <th scope="row">设备同步</th>
            <td>确认 Kindle 已联网并登录同一亚马逊帐户，手动同步后查看书库中的“全部”和“文档”。</td>
          </tr>
        </tbody>
      </table>
    </section>

    <footer class="muted guide-source">
      <p>规则参考：</p>
      <p>
        <a
          class="guide-link"
          href="https://www.amazon.com/gp/help/customer/display.html?nodeId=G7NECT4B4ZWHQ8WV"
          target="_blank"
          rel="noopener noreferrer"
        >
          亚马逊邮箱传输说明
        </a>
      </p>
      <p>
        <a
          class="guide-link"
          href="https://www.amazon.com/gp/help/customer/display.html?nodeId=GX9XLEVV8G4DB28H"
          target="_blank"
          rel="noopener noreferrer"
        >
          认可发件邮箱设置
        </a>
      </p>
      <p>
        <a
          class="guide-link"
          href="https://support.google.com/mail/answer/6584?hl=zh-Hans"
          target="_blank"
          rel="noopener noreferrer"
        >
          Gmail 附件大小说明
        </a>
      </p>
    </footer>
  </article>
</template>

<style scoped>
@import '../styles/library.css';

.kindle-guide {
  max-width: 860px;
  line-height: 1.8;
}

.kindle-guide h1 {
  margin-top: 20px;
}

.kindle-guide section {
  margin-top: 28px;
}

.kindle-guide li + li {
  margin-top: 8px;
}

.guide-link {
  color: var(--app-accent);
  text-underline-offset: 3px;
}

table {
  width: 100%;
  border-collapse: collapse;
  background: var(--app-surface);
}

th,
td {
  padding: 12px 16px;
  border: 1px solid var(--app-border);
  text-align: left;
  vertical-align: top;
}

tbody th {
  width: 6em;
  font-weight: 500;
}

.guide-source {
  margin-top: 28px;
}
</style>
