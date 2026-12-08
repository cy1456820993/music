# 我的音乐 · 私人云端播放器

一个装在 iPhone 主屏幕上的自建听歌 App。歌曲放在你自己的 GitHub 仓库，手机打开就能听，支持锁屏封面、耳机线控、断网重听。

纯静态项目，零后端、零服务器成本，GitHub Pages 免费托管。

---

## 一、部署（约 3 分钟）

### 1. 建仓库

打开 [github.com/new](https://github.com/new)，填仓库名（比如 `music`），选 **Public**，点 Create repository。

> 必须选 Public：免费账号的 GitHub Pages 只对公开仓库开放。

### 2. 上传文件

进入新建的仓库，点 **Add file → Upload files**，把本项目里这些**全部**拖进去（注意保持文件夹结构）：

```
index.html
manifest.webmanifest
sw.js
assets/     （style.css、app.js、config.js）
icons/      （5 个 png）
songs/      （先放着 README.md，之后塞 mp3 进来）
tools/      （password.html，可选）
```

拖拽时把 `assets`、`icons`、`songs` 三个**文件夹整个拖入**即可。底部填一句提交说明，点 **Commit changes**。

### 3. （可选）改名字

打开 `assets/config.js`，把 `siteTitle` 改成你想要的名字，顺手把口令改了（见第三节）。

仓库地址不用填 —— 部署在 GitHub Pages 上时程序会按访问地址自动识别 `用户名/仓库名`。只有当你想让 App 读**另一个仓库**的歌时，才需要手动填 `repo`。

### 4. 开启 Pages

仓库 **Settings → Pages** → Source 选 **Deploy from a branch** → Branch 选 **main**、目录选 **/ (root)** → Save。

等 1～2 分钟，页面顶部会出现你的地址：

```
https://你的用户名.github.io/music/
```

### 5. 装到 iPhone

用 **Safari** 打开这个地址（微信/Chrome 内置浏览器不行）：

1. 输入口令进入
2. 点底部分享按钮 → **添加到主屏幕**
3. 桌面上就有了 App 图标，打开是全屏无地址栏的，跟原生 App 一样

---

## 二、上传歌曲

打开仓库的 `songs` 文件夹 → **Add file → Upload files** → 把 mp3 拖进去 → Commit。

回到 App 里点右上角 **⟳** 刷新，新歌就出来了。

文件名建议写成 `歌手 - 歌名.mp3`，App 会自动拆出歌手和歌名。也支持 `01 歌名.mp3` 这种带音轨号的写法。

> 顺序想自己定、或者歌名要中文别名，就在 `songs/` 里加一个 `songs.json`，格式见 [songs/README.md](songs/README.md)。

---

## 三、改口令

默认口令是 `music2026`，**一定要改掉**。

1. 打开 `tools/password.html`（本地双击，或直接访问 `https://你的用户名.github.io/music/tools/password.html`）
2. 输入新口令，点生成，复制那串哈希
3. 粘贴到 `assets/config.js` 的 `passHash` 字段，提交

改完如果手机上还是旧口令就能进，去 Safari 设置里清一下这个站点的数据，或者换个口令再试。

> 说明：这是**前端口令**，用来挡住随手点开链接的人。仓库是公开的，懂技术的人翻源码能找到文件直链。真要严格保密得用私有仓库 + 后端鉴权，那就不是免费方案了。

---

## 四、功能清单

- 歌曲列表、搜索、全部播放、随机播放
- 播放/暂停、上一首/下一首、拖动进度、列表循环/单曲循环/播完停止
- 锁屏和通知中心显示歌名歌手封面，耳机线控、AirPods 双击切歌都能用
- 切到别的 App 或锁屏后继续播放
- 已播放过的歌会被缓存，没网也能重听
- 加到主屏幕后全屏运行，独立图标，带启动画面配色

## 五、已知限制

- **不支持后台长时间离屏缓存整张歌单**：只有播放过的歌才会进缓存。iPhone 的 Safari 对 PWA 存储有上限，歌多了不要指望全部离线。
- **首次播放要等缓冲**：GitHub Pages 在境外，国内移动网络下偶尔慢。单曲建议压到 10 MB 以内。
- **GitHub 仓库建议控制在 1 GB 以内**，单文件不超过 100 MB（这是 GitHub 的硬限制），单月流量超 100 GB 会被限速。
- **不支持歌词**、不支持无损高码率解码（Safari 对 flac 支持有限，wav 体积大，推荐 mp3/m4a）。
- GitHub 的歌曲列表接口未登录时每小时限 60 次，App 已经做了 10 分钟本地缓存，正常用不会碰到。

## 六、文件结构

```
.
├── index.html              入口页面
├── manifest.webmanifest    PWA 配置（图标、全屏）
├── sw.js                   Service Worker（离线缓存）
├── assets/
│   ├── config.js           ★ 唯一需要改的配置
│   ├── style.css           样式
│   └── app.js              播放器逻辑
├── icons/                  桌面图标
├── songs/                  放歌的地方
└── tools/password.html     口令哈希生成器
```

## 七、本地调试

直接双击 `index.html` 能看界面，但读不到歌曲列表（`file://` 协议限制 fetch）。要完整测试，在本目录起一个本地服务器：

```bash
python -m http.server 8080
```

然后访问 `http://localhost:8080`。