import { $ as $fetch } from './nitro.mjs';
import { ProxyAgent } from 'undici';

// 从环境变量读取代理配置
const proxyUrl = process.env.HTTP_PROXY || process.env.HTTPS_PROXY || process.env.http_proxy || process.env.https_proxy;

const fetchOptions = {
  headers: {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
  },
  timeout: 1e4,
  retry: 3
};

// 如果配置了代理,添加代理支持
if (proxyUrl) {
  console.log(`Using proxy: ${proxyUrl}`);
  fetchOptions.dispatcher = new ProxyAgent(proxyUrl);
}

const myFetch = $fetch.create(fetchOptions);

export { myFetch as m };
