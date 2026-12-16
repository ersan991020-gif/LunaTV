/* eslint-disable @typescript-eslint/no-explicit-any, no-console, @typescript-eslint/no-non-null-assertion */

import { db } from '@/lib/db';

import { AdminConfig } from './admin.types';

export interface ApiSite {
  key: string;
  api: string;
  name: string;
  detail?: string;
}

export interface LiveCfg {
  name: string;
  url: string;
  ua?: string;
  epg?: string; // 节目单
}

interface ConfigFileStruct {
  cache_time?: number;
  api_site?: {
    [key: string]: ApiSite;
  };
  custom_category?: {
    name?: string;
    type: 'movie' | 'tv';
    query: string;
  }[];
  lives?: {
    [key: string]: LiveCfg;
  }
}

export const API_CONFIG = {
  search: {
    path: '?ac=videolist&wd=',
    pagePath: '?ac=videolist&wd={query}&pg={page}',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      Accept: 'application/json',
    },
  },
  detail: {
    path: '?ac=videolist&ids=',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      Accept: 'application/json',
    },
  },
};

// 在模块加载时根据环境决定配置来源
let cachedConfig: AdminConfig;
// 缓存写入时间：超过 TTL 后重新读库，
// 使多实例部署下另一实例修改的配置（封禁、换源、公告等）能自动生效
let cachedConfigAt = 0;
// 正在进行中的读取，避免冷启动时并发请求同时打库
let pendingConfig: Promise<AdminConfig> | null = null;
const CONFIG_TTL_MS = 5 * 60 * 1000;

// ==== 默认播放源（本仓库自用，localstorage 模式下从代码注入）====
const DEFAULT_CONFIG_FILE = "{\"cache_time\": 7200, \"api_site\": {\"iqiyizyapi.com\": {\"name\": \"🎬-爱奇艺-\", \"api\": \"https://iqiyizyapi.com/api.php/provide/vod\", \"detail\": \"https://iqiyizyapi.com\"}, \"dbzy.tv\": {\"name\": \"🎬豆瓣资源\", \"api\": \"https://caiji.dbzy5.com/api.php/provide/vod\", \"detail\": \"https://dbzy.tv\"}, \"mtzy.me\": {\"name\": \"🎬茅台资源\", \"api\": \"https://caiji.maotaizy.cc/api.php/provide/vod\", \"detail\": \"https://mtzy.me\"}, \"wolongzyw.com\": {\"name\": \"🎬卧龙资源\", \"api\": \"https://wolongzyw.com/api.php/provide/vod\", \"detail\": \"https://wolongzyw.com\"}, \"ikunzy.com\": {\"name\": \"🎬iKun资源\", \"api\": \"https://ikunzyapi.com/api.php/provide/vod\", \"detail\": \"https://ikunzy.com\"}, \"dyttzyapi.com\": {\"name\": \"🎬电影天堂\", \"api\": \"http://caiji.dyttzyapi.com/api.php/provide/vod\", \"detail\": \"http://caiji.dyttzyapi.com\"}, \"www.maoyanzy.com\": {\"name\": \"🎬猫眼资源\", \"api\": \"https://api.maoyanapi.top/api.php/provide/vod\", \"detail\": \"https://www.maoyanzy.com\"}, \"cj.lzcaiji.com\": {\"name\": \"🎬量子资源\", \"api\": \"https://cj.lzcaiji.com/api.php/provide/vod\", \"detail\": \"https://cj.lzcaiji.com\"}, \"360zy.com\": {\"name\": \"🎬360 资源\", \"api\": \"https://360zyzz.com/api.php/provide/vod\", \"detail\": \"https://360zy.com\"}, \"jszyapi.com\": {\"name\": \"🎬极速资源\", \"api\": \"https://jszyapi.com/api.php/provide/vod\", \"detail\": \"https://jszyapi.com\"}, \"www.moduzy.net\": {\"name\": \"🎬魔都资源\", \"api\": \"https://www.mdzyapi.com/api.php/provide/vod\", \"detail\": \"https://www.moduzy.net\"}, \"ffzyapi.com\": {\"name\": \"🎬非凡资源\", \"api\": \"https://api.ffzyapi.com/api.php/provide/vod\", \"detail\": \"https://cj.ffzyapi.com\"}, \"bfzy.tv\": {\"name\": \"🎬暴风资源\", \"api\": \"https://bfzyapi.com/api.php/provide/vod\", \"detail\": \"https://bfzy.tv\"}, \"zuida.xyz\": {\"name\": \"🎬最大资源\", \"api\": \"https://api.zuidapi.com/api.php/provide/vod\", \"detail\": \"https://zuida.xyz\"}, \"wujinzy.me\": {\"name\": \"🎬无尽资源\", \"api\": \"https://api.wujinapi.me/api.php/provide/vod\", \"detail\": \"https://wujinzy.com\"}, \"xinlangapi.com\": {\"name\": \"🎬新浪资源\", \"api\": \"https://api.xinlangapi.com/xinlangapi.php/provide/vod\", \"detail\": \"https://xinlangapi.com\"}, \"api.wwzy.tv\": {\"name\": \"🎬旺旺资源\", \"api\": \"https://api.wwzy.tv/api.php/provide/vod\", \"detail\": \"https://api.wwzy.tv\"}, \"www.subozy.com\": {\"name\": \"🎬速播资源\", \"api\": \"https://subocaiji.com/api.php/provide/vod\", \"detail\": \"https://www.subozy.com\"}, \"jinyingzy.com\": {\"name\": \"🎬金鹰点播\", \"api\": \"https://jyzyapi.com/provide/vod/from/jinyingyun/at/json\", \"detail\": \"https://jinyingzy.com\"}, \"p2100.net\": {\"name\": \"🎬飘零资源\", \"api\": \"https://p2100.net/api.php/provide/vod\", \"detail\": \"https://p2100.net\"}, \"api.ukuapi88.com\": {\"name\": \"🎬U酷影视\", \"api\": \"https://api.ukuapi88.com/api.php/provide/vod\", \"detail\": \"https://www.ukuzy.com\"}, \"api.guangsuapi.com\": {\"name\": \"🎬光速资源\", \"api\": \"https://api.guangsuapi.com/api.php/provide/vod\", \"detail\": \"https://api.guangsuapi.com\"}, \"www.hongniuzy.com\": {\"name\": \"🎬红牛资源\", \"api\": \"https://www.hongniuzy2.com/api.php/provide/vod\", \"detail\": \"https://www.hongniuzy.com\"}, \"caiji.moduapi.cc\": {\"name\": \"🎬魔都动漫\", \"api\": \"https://caiji.moduapi.cc/api.php/provide/vod\", \"detail\": \"https://caiji.moduapi.cc\"}, \"www.ryzyw.com\": {\"name\": \"🎬如意资源\", \"api\": \"https://cj.rycjapi.com/api.php/provide/vod\", \"detail\": \"https://www.ryzyw.com\"}, \"www.haohuazy.com\": {\"name\": \"🎬豪华资源\", \"api\": \"https://hhzyapi.com/api.php/provide/vod\", \"detail\": \"https://www.haohuazy.com\"}, \"bdzy1.com\": {\"name\": \"🎬百度云zy\", \"api\": \"https://pz.v88.qzz.io/?url=https://api.apibdzy.com/api.php/provide/vod\", \"detail\": \"https://bdzy1.com\"}, \"lovedan.net\": {\"name\": \"🎬艾旦影视\", \"api\": \"https://pz.v88.qzz.io/?url=https://lovedan.net/api.php/provide/vod\", \"detail\": \"https://lovedan.net\"}, \"lzizy.net\": {\"_comment\": \"备用\", \"name\": \"🎬量子影视\", \"api\": \"https://cj.lziapi.com/api.php/provide/vod\", \"detail\": \"https://lzizy.net\"}, \"zuidazy.co\": {\"_comment\": \"备用\", \"name\": \"🎬最大点播\", \"api\": \"https://zuidazy.me/api.php/provide/vod\", \"detail\": \"https://zuidazy.co\"}, \"wujinzy.com\": {\"_comment\": \"备用\", \"name\": \"🎬无尽影视\", \"api\": \"https://api.wujinapi.com/api.php/provide/vod\", \"detail\": \"https://wujinzy.com\"}, \"wwzy.tv\": {\"_comment\": \"备用\", \"name\": \"🎬旺旺短剧\", \"api\": \"https://wwzy.tv/api.php/provide/vod\", \"detail\": \"https://wwzy.tv\"}, \"1080zyk4.com\": {\"_comment\": \"无法搜索\", \"name\": \"🎬优质资源\", \"api\": \"https://api.yzzy-api.com/inc/apijson.php\", \"detail\": \"https://1080zyk4.com\"}, \"www.huyaapi.com\": {\"_comment\": \"污染搜索结果\", \"name\": \"🎬虎牙资源\", \"api\": \"https://www.huyaapi.com/api.php/provide/vod\", \"detail\": \"https://www.huyaapi.com\"}, \"yayazy3.com\": {\"_comment\": \"暂不支持搜索\", \"name\": \"🎬鸭鸭资源\", \"api\": \"https://cj.yayazy.net/api.php/provide/vod\", \"detail\": \"https://yayazy3.com\"}, \"suonizy.net\": {\"_comment\": \"暂不支持搜索\", \"name\": \"🎬索尼资源\", \"api\": \"https://suoniapi.com/api.php/provide/vod\", \"detail\": \"https://suonizy.net\"}, \"kuaichezy.com\": {\"_comment\": \"暂不支持搜索\", \"name\": \"🎬快车资源\", \"api\": \"https://caiji.kuaichezy.org/api.php/provide/vod\", \"detail\": \"https://kuaichezy.com\"}, \"shandianzy.com\": {\"_comment\": \"暂不支持搜索\", \"name\": \"🎬闪电资源\", \"api\": \"https://xsd.sdzyapi.com/api.php/provide/vod\", \"detail\": \"https://shandianzy.com\"}, \"yhzy.cc\": {\"_comment\": \" 403 Forbidden \", \"name\": \"🎬樱花资源\", \"api\": \"https://m3u8.apiyhzy.com/api.php/provide/vod\", \"detail\": \"https://yhzy.cc\"}, \"91md.me\": {\"name\": \"🔞麻豆视频\", \"api\": \"https://91md.me/api.php/provide/vod\", \"detail\": \"https://91md.me\"}, \"155zy2.com\": {\"name\": \"🔞155-资源\", \"api\": \"https://155api.com/api.php/provide/vod\", \"detail\": \"https://155zy2.com\"}, \"apiyutu.com\": {\"name\": \"🔞玉兔资源\", \"api\": \"https://apiyutu.com/api.php/provide/vod\", \"detail\": \"https://apiyutu.com\"}, \"fhapi9.com\": {\"name\": \"🔞番号资源\", \"api\": \"http://fhapi9.com/api.php/provide/vod\", \"detail\": \"http://fhapi9.com\"}, \"apilsbzy1.com\": {\"name\": \"🔞-老色逼-\", \"api\": \"https://apilsbzy1.com/api.php/provide/vod\", \"detail\": \"https://apilsbzy1.com\"}, \"xiaojizy.live\": {\"name\": \"🔞小鸡资源\", \"api\": \"https://api.xiaojizy.live/provide/vod\", \"detail\": \"https://xiaojizy.live\"}, \"hsckzy.xyz\": {\"name\": \"🔞黄色仓库\", \"api\": \"https://hsckzy.xyz/api.php/provide/vod\", \"detail\": \"https://hsckzy.xyz\"}, \"apidanaizi.com\": {\"name\": \"🔞-大奶子-\", \"api\": \"https://apidanaizi.com/api.php/provide/vod\", \"detail\": \"https://apidanaizi.com\"}, \"jkunzyapi.com\": {\"name\": \"🔞jkun资源\", \"api\": \"https://jkunzyapi.com/api.php/provide/vod\", \"detail\": \"https://jkunzyapi.com\"}, \"lbapi9.com\": {\"name\": \"🔞乐播资源\", \"api\": \"https://lbapi9.com/api.php/provide/vod\", \"detail\": \"https://lbapi9.com\"}, \"Naixxzy.com\": {\"name\": \"🔞奶香资源\", \"api\": \"https://Naixxzy.com/api.php/provide/vod\", \"detail\": \"https://Naixxzy.com\"}, \"slapibf.com\": {\"name\": \"🔞森林资源\", \"api\": \"https://beiyong.slapibf.com/api.php/provide/vod\", \"detail\": \"https://slapibf.com\"}, \"apilj.com\": {\"name\": \"🔞辣椒资源\", \"api\": \"https://apilj.com/api.php/provide/vod\", \"detail\": \"https://apilj.com\"}, \"shayuapi.com\": {\"name\": \"🔞鲨鱼资源\", \"api\": \"https://shayuapi.com/api.php/provide/vod\", \"detail\": \"https://shayuapi.com\"}, \"doudouzy.com\": {\"_comment\": \" 不稳定 \", \"name\": \"🔞豆豆资源\", \"api\": \"https://api.douapi.cc/api.php/provide/vod\", \"detail\": \"https://doudouzy.com\"}, \"didizy.com\": {\"name\": \"🔞滴滴资源\", \"api\": \"https://api.ddapi.cc/api.php/provide/vod\", \"detail\": \"https://didizy.com\"}, \"heiliaozy.cc\": {\"name\": \"🔞黑料资源\", \"api\": \"https://www.heiliaozyapi.com/api.php/provide/vod\", \"detail\": \"https://heiliaozy.cc\"}, \"thzy8.me\": {\"name\": \"🔞桃花资源\", \"api\": \"https://thzy1.me/api.php/provide/vod\", \"detail\": \"https://thzy8.me\"}, \"www.jingpinx.com\": {\"name\": \"🔞精品资源\", \"api\": \"https://www.jingpinx.com/api.php/provide/vod\", \"detail\": \"https://www.jingpinx.com\"}, \"ckzy.me\": {\"_comment\": \"无搜索结果\", \"name\": \"🔞 CK-资源\", \"api\": \"https://ckzy.me/api.php/provide/vod\", \"detail\": \"https://ckzy.me\"}, \"souavzyw.com\": {\"name\": \"🔞souavZY\", \"api\": \"https://api.souavzyw.net/api.php/provide/vod\", \"detail\": \"https://api.souavzyw.net\"}, \"www.xxibaozyw.com\": {\"_comment\": \"无搜索结果\", \"name\": \"🔞细胞资源\", \"api\": \"https://www.xxibaozyw.com/api.php/provide/vod\", \"detail\": \"https://www.xxibaozyw.com\"}, \"xiangjiaozyw.com\": {\"_comment\": \"无搜索结果\", \"name\": \"🔞香蕉资源\", \"api\": \"https://www.xiangjiaozyw.com/api.php/provide/vod\", \"detail\": \"https://www.xiangjiaozyw.com\"}, \"www.msnii.com\": {\"_comment\": \"无法搜索\", \"name\": \"🔞-美少女-\", \"api\": \"https://www.msnii.com/api/json.php\", \"detail\": \"https://www.msnii.com\"}, \"www.pgxdy.com\": {\"_comment\": \"无法搜索\", \"name\": \"🔞-黄AVZY\", \"api\": \"https://www.pgxdy.com/api/json.php\", \"detail\": \"https://www.pgxdy.com\"}, \"www.kxgav.com\": {\"_comment\": \"无法搜索\", \"name\": \"🔞白嫖资源\", \"api\": \"https://www.kxgav.com/api/json.php\", \"detail\": \"https://www.kxgav.com\"}, \"xingba111.com\": {\"_comment\": \"403 Forbidden\", \"name\": \"🔞杏吧资源\", \"api\": \"https://xingba222.com/api.php/provide/vod\", \"detail\": \"https://xingba111.com\"}, \"dadizy11.com\": {\"_comment\": \"污染搜索结果\", \"name\": \"🔞大地资源\", \"api\": \"https://dadiapi.com/feifei\", \"detail\": \"https://dadizy11.com\"}, \"semaozy1.com\": {\"_comment\": \"无法搜索\", \"name\": \"🔞色猫资源\", \"api\": \"https://caiji.semaozy.net/inc/apijson_vod.php/provide/vod\", \"detail\": \"https://semaozy1.com\"}, \"aosikazy.com\": {\"_comment\": \"禁止搜索结果\", \"name\": \"🔞-奥斯卡-\", \"api\": \"https://aosikazy.com/api.php/provide/vod\", \"detail\": \"https://aosikazy.com\"}}}";



// 从配置文件补充管理员配置
export function refineConfig(adminConfig: AdminConfig): AdminConfig {
  let fileConfig: ConfigFileStruct;
  try {
    fileConfig = JSON.parse(adminConfig.ConfigFile) as ConfigFileStruct;
  } catch (e) {
    fileConfig = {} as ConfigFileStruct;
  }

  // 合并文件中的源信息
  const apiSitesFromFile = Object.entries(fileConfig.api_site || []);
  const currentApiSites = new Map(
    (adminConfig.SourceConfig || []).map((s) => [s.key, s])
  );

  apiSitesFromFile.forEach(([key, site]) => {
    const existingSource = currentApiSites.get(key);
    if (existingSource) {
      // 如果已存在，只覆盖 name、api、detail 和 from
      existingSource.name = site.name;
      existingSource.api = site.api;
      existingSource.detail = site.detail;
      existingSource.from = 'config';
    } else {
      // 如果不存在，创建新条目
      currentApiSites.set(key, {
        key,
        name: site.name,
        api: site.api,
        detail: site.detail,
        from: 'config',
        disabled: false,
      });
    }
  });

  // 检查现有源是否在 fileConfig.api_site 中，如果不在则标记为 custom
  const apiSitesFromFileKey = new Set(apiSitesFromFile.map(([key]) => key));
  currentApiSites.forEach((source) => {
    if (!apiSitesFromFileKey.has(source.key)) {
      source.from = 'custom';
    }
  });

  // 将 Map 转换回数组
  adminConfig.SourceConfig = Array.from(currentApiSites.values());

  // 覆盖 CustomCategories
  const customCategoriesFromFile = fileConfig.custom_category || [];
  const currentCustomCategories = new Map(
    (adminConfig.CustomCategories || []).map((c) => [c.query + c.type, c])
  );

  customCategoriesFromFile.forEach((category) => {
    const key = category.query + category.type;
    const existedCategory = currentCustomCategories.get(key);
    if (existedCategory) {
      existedCategory.name = category.name;
      existedCategory.query = category.query;
      existedCategory.type = category.type;
      existedCategory.from = 'config';
    } else {
      currentCustomCategories.set(key, {
        name: category.name,
        type: category.type,
        query: category.query,
        from: 'config',
        disabled: false,
      });
    }
  });

  // 检查现有 CustomCategories 是否在 fileConfig.custom_category 中，如果不在则标记为 custom
  const customCategoriesFromFileKeys = new Set(
    customCategoriesFromFile.map((c) => c.query + c.type)
  );
  currentCustomCategories.forEach((category) => {
    if (!customCategoriesFromFileKeys.has(category.query + category.type)) {
      category.from = 'custom';
    }
  });

  // 将 Map 转换回数组
  adminConfig.CustomCategories = Array.from(currentCustomCategories.values());

  const livesFromFile = Object.entries(fileConfig.lives || []);
  const currentLives = new Map(
    (adminConfig.LiveConfig || []).map((l) => [l.key, l])
  );
  livesFromFile.forEach(([key, site]) => {
    const existingLive = currentLives.get(key);
    if (existingLive) {
      existingLive.name = site.name;
      existingLive.url = site.url;
      existingLive.ua = site.ua;
      existingLive.epg = site.epg;
    } else {
      // 如果不存在，创建新条目
      currentLives.set(key, {
        key,
        name: site.name,
        url: site.url,
        ua: site.ua,
        epg: site.epg,
        channelNumber: 0,
        from: 'config',
        disabled: false,
      });
    }
  });

  // 检查现有 LiveConfig 是否在 fileConfig.lives 中，如果不在则标记为 custom
  const livesFromFileKeys = new Set(livesFromFile.map(([key]) => key));
  currentLives.forEach((live) => {
    if (!livesFromFileKeys.has(live.key)) {
      live.from = 'custom';
    }
  });

  // 将 Map 转换回数组
  adminConfig.LiveConfig = Array.from(currentLives.values());

  return adminConfig;
}

async function getInitConfig(configFile: string, subConfig: {
  URL: string;
  AutoUpdate: boolean;
  LastCheck: string;
} = {
    URL: "",
    AutoUpdate: false,
    LastCheck: "",
  }): Promise<AdminConfig> {
  let cfgFile: ConfigFileStruct;
  try {
    cfgFile = JSON.parse(configFile) as ConfigFileStruct;
  } catch (e) {
    cfgFile = {} as ConfigFileStruct;
  }
  const adminConfig: AdminConfig = {
    ConfigFile: configFile,
    ConfigSubscribtion: subConfig,
    SiteConfig: {
      SiteName: process.env.NEXT_PUBLIC_SITE_NAME || 'MoonTV',
      Announcement:
        process.env.ANNOUNCEMENT ||
        '本网站仅提供影视信息搜索服务，所有内容均来自第三方网站。本站不存储任何视频资源，不对任何内容的准确性、合法性、完整性负责。',
      SearchDownstreamMaxPage:
        Number(process.env.NEXT_PUBLIC_SEARCH_MAX_PAGE) || 5,
      SiteInterfaceCacheTime: cfgFile.cache_time || 7200,
      DoubanProxyType:
        process.env.NEXT_PUBLIC_DOUBAN_PROXY_TYPE || 'cmliussss-cdn-tencent',
      DoubanProxy: process.env.NEXT_PUBLIC_DOUBAN_PROXY || '',
      DoubanImageProxyType:
        process.env.NEXT_PUBLIC_DOUBAN_IMAGE_PROXY_TYPE || 'cmliussss-cdn-tencent',
      DoubanImageProxy: process.env.NEXT_PUBLIC_DOUBAN_IMAGE_PROXY || '',
      DisableYellowFilter:
        process.env.NEXT_PUBLIC_DISABLE_YELLOW_FILTER === 'true',
      FluidSearch:
        process.env.NEXT_PUBLIC_FLUID_SEARCH !== 'false',
      EnableWebLive: false,
    },
    UserConfig: {
      Users: [],
    },
    SourceConfig: [],
    CustomCategories: [],
    LiveConfig: [],
  };

  // 补充用户信息
  let userNames: string[] = [];
  try {
    userNames = await db.getAllUsers();
  } catch (e) {
    console.error('获取用户列表失败:', e);
  }
  const allUsers = userNames.filter((u) => u !== process.env.USERNAME).map((u) => ({
    username: u,
    role: 'user',
    banned: false,
  }));
  allUsers.unshift({
    username: process.env.USERNAME!,
    role: 'owner',
    banned: false,
  });
  adminConfig.UserConfig.Users = allUsers as any;

  // 从配置文件中补充源信息
  Object.entries(cfgFile.api_site || []).forEach(([key, site]) => {
    adminConfig.SourceConfig.push({
      key: key,
      name: site.name,
      api: site.api,
      detail: site.detail,
      from: 'config',
      disabled: false,
    });
  });

  // 从配置文件中补充自定义分类信息
  cfgFile.custom_category?.forEach((category) => {
    adminConfig.CustomCategories.push({
      name: category.name || category.query,
      type: category.type,
      query: category.query,
      from: 'config',
      disabled: false,
    });
  });

  // 从配置文件中补充直播源信息
  Object.entries(cfgFile.lives || []).forEach(([key, live]) => {
    if (!adminConfig.LiveConfig) {
      adminConfig.LiveConfig = [];
    }
    adminConfig.LiveConfig.push({
      key,
      name: live.name,
      url: live.url,
      ua: live.ua,
      epg: live.epg,
      channelNumber: 0,
      from: 'config',
      disabled: false,
    });
  });

  return adminConfig;
}

export async function getConfig(): Promise<AdminConfig> {
  // 命中未过期的内存缓存
  if (cachedConfig && Date.now() - cachedConfigAt < CONFIG_TTL_MS) {
    return cachedConfig;
  }

  // 已有在途读取则复用，避免并发重复打库
  if (pendingConfig) {
    return pendingConfig;
  }

  pendingConfig = (async () => {
    // 读 db
    let adminConfig: AdminConfig | null = null;
    try {
      adminConfig = await db.getAdminConfig();
      // 源为空的场合（例如 localstorage 模式）注入代码内置的默认源
      try {
        if (adminConfig) {
          const parsed = JSON.parse(adminConfig.ConfigFile || '{}');
          if (!parsed.api_site || Object.keys(parsed.api_site).length === 0) {
            adminConfig.ConfigFile = DEFAULT_CONFIG_FILE;
          }
        }
      } catch {
        if (adminConfig) adminConfig.ConfigFile = DEFAULT_CONFIG_FILE;
      }
    } catch (e) {
      console.error('获取管理员配置失败:', e);
      // 读库失败时回退到旧缓存，避免整站不可用
      if (cachedConfig) {
        cachedConfigAt = Date.now();
        return cachedConfig;
      }
    }

    // db 中无配置，执行一次初始化
    const needInit = !adminConfig;
    if (!adminConfig) {
      adminConfig = await getInitConfig("");
    }
    adminConfig = configSelfCheck(adminConfig);
    cachedConfig = adminConfig;
    cachedConfigAt = Date.now();
    // 仅在首次初始化时回写，避免每次缓存过期都产生一次写库
    if (needInit) {
      try {
        await db.saveAdminConfig(cachedConfig);
      } catch (e) {
        console.error('保存管理员配置失败:', e);
      }
    }
    return cachedConfig;
  })().finally(() => {
    pendingConfig = null;
  });

  return pendingConfig;
}

export function configSelfCheck(adminConfig: AdminConfig): AdminConfig {
  // 确保必要的属性存在和初始化
  if (!adminConfig.UserConfig) {
    adminConfig.UserConfig = { Users: [] };
  }
  if (!adminConfig.UserConfig.Users || !Array.isArray(adminConfig.UserConfig.Users)) {
    adminConfig.UserConfig.Users = [];
  }
  if (!adminConfig.SourceConfig || !Array.isArray(adminConfig.SourceConfig)) {
    adminConfig.SourceConfig = [];
  }
  if (!adminConfig.CustomCategories || !Array.isArray(adminConfig.CustomCategories)) {
    adminConfig.CustomCategories = [];
  }
  if (!adminConfig.LiveConfig || !Array.isArray(adminConfig.LiveConfig)) {
    adminConfig.LiveConfig = [];
  }

  // 站长变更自检
  const ownerUser = process.env.USERNAME;

  // 去重
  const seenUsernames = new Set<string>();
  adminConfig.UserConfig.Users = adminConfig.UserConfig.Users.filter((user) => {
    if (seenUsernames.has(user.username)) {
      return false;
    }
    seenUsernames.add(user.username);
    return true;
  });
  // 过滤站长
  const originOwnerCfg = adminConfig.UserConfig.Users.find((u) => u.username === ownerUser);
  adminConfig.UserConfig.Users = adminConfig.UserConfig.Users.filter((user) => user.username !== ownerUser);
  // 其他用户不得拥有 owner 权限
  adminConfig.UserConfig.Users.forEach((user) => {
    if (user.role === 'owner') {
      user.role = 'user';
    }
  });
  // 重新添加回站长
  adminConfig.UserConfig.Users.unshift({
    username: ownerUser!,
    role: 'owner',
    banned: false,
    enabledApis: originOwnerCfg?.enabledApis || undefined,
    tags: originOwnerCfg?.tags || undefined,
  });

  // 采集源去重
  const seenSourceKeys = new Set<string>();
  adminConfig.SourceConfig = adminConfig.SourceConfig.filter((source) => {
    if (seenSourceKeys.has(source.key)) {
      return false;
    }
    seenSourceKeys.add(source.key);
    return true;
  });

  // 自定义分类去重
  const seenCustomCategoryKeys = new Set<string>();
  adminConfig.CustomCategories = adminConfig.CustomCategories.filter((category) => {
    if (seenCustomCategoryKeys.has(category.query + category.type)) {
      return false;
    }
    seenCustomCategoryKeys.add(category.query + category.type);
    return true;
  });

  // 直播源去重
  const seenLiveKeys = new Set<string>();
  adminConfig.LiveConfig = adminConfig.LiveConfig.filter((live) => {
    if (seenLiveKeys.has(live.key)) {
      return false;
    }
    seenLiveKeys.add(live.key);
    return true;
  });

  return adminConfig;
}

export async function resetConfig() {
  let originConfig: AdminConfig | null = null;
  try {
    originConfig = await db.getAdminConfig();
  } catch (e) {
    console.error('获取管理员配置失败:', e);
  }
  if (!originConfig) {
    originConfig = {} as AdminConfig;
  }
  const adminConfig = await getInitConfig(originConfig.ConfigFile, originConfig.ConfigSubscribtion);
  cachedConfig = adminConfig;
  cachedConfigAt = Date.now();
  await db.saveAdminConfig(adminConfig);

  return;
}

export async function getCacheTime(): Promise<number> {
  const config = await getConfig();
  return config.SiteConfig.SiteInterfaceCacheTime || 7200;
}

export async function getAvailableApiSites(user?: string): Promise<ApiSite[]> {
  const config = await getConfig();
  const allApiSites = config.SourceConfig.filter((s) => !s.disabled);

  if (!user) {
    return allApiSites;
  }

  const userConfig = config.UserConfig.Users.find((u) => u.username === user);
  if (!userConfig) {
    return allApiSites;
  }

  // 优先根据用户自己的 enabledApis 配置查找
  if (userConfig.enabledApis && userConfig.enabledApis.length > 0) {
    const userApiSitesSet = new Set(userConfig.enabledApis);
    return allApiSites.filter((s) => userApiSitesSet.has(s.key)).map((s) => ({
      key: s.key,
      name: s.name,
      api: s.api,
      detail: s.detail,
    }));
  }

  // 如果没有 enabledApis 配置，则根据 tags 查找
  if (userConfig.tags && userConfig.tags.length > 0 && config.UserConfig.Tags) {
    const enabledApisFromTags = new Set<string>();

    // 遍历用户的所有 tags，收集对应的 enabledApis
    userConfig.tags.forEach(tagName => {
      const tagConfig = config.UserConfig.Tags?.find(t => t.name === tagName);
      if (tagConfig && tagConfig.enabledApis) {
        tagConfig.enabledApis.forEach(apiKey => enabledApisFromTags.add(apiKey));
      }
    });

    if (enabledApisFromTags.size > 0) {
      return allApiSites.filter((s) => enabledApisFromTags.has(s.key)).map((s) => ({
        key: s.key,
        name: s.name,
        api: s.api,
        detail: s.detail,
      }));
    }
  }

  // 如果都没有配置，返回所有可用的 API 站点
  return allApiSites;
}

export async function setCachedConfig(config: AdminConfig) {
  cachedConfig = config;
  cachedConfigAt = Date.now();
}