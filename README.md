# Rainroom · 赛博朋克城市雨夜

窗外的列车驶过弯道，车灯掠过湿漉漉的轨道。屋里留着一盏灯，窗边的人可以是晚读，也可以是穿着居家卫衣的 D.Va。

An interactive rainy-night wallpaper for browsers and Wallpaper Engine. Choose **Night Reader** or **D.Va**, or turn off the character and watch the trains. [English quick start](#english-quick-start)

![晚读和窗外的夜景](docs/night-reader.jpg)

## 打开房间

[下载项目 ZIP](https://github.com/ylty0713/Rainroom/archive/refs/heads/main.zip)，解压后保留 `wallpaper` 目录的完整结构。

- **浏览器**　用 Chrome 或 Edge 打开 [wallpaper/index.html](wallpaper/index.html)。运行壁纸无需安装依赖。
- **Wallpaper Engine**　在壁纸编辑器中打开 [wallpaper/project.json](wallpaper/project.json)。如需桌面浮动菜单，在壁纸属性里打开「显示屏幕控制栏」。
- **切换中文**　点右下角的 **Settings**，在第一行 **Language** 选择「简体中文」。浏览器会在本地保存设置。在 Wallpaper Engine 中，请用宿主的壁纸属性保存长期设置。

| 面板 | 可以调节的内容 |
| --- | --- |
| Room · 房间 | 床头灯、人物、左右窗帘、鼠标视差和室内亮度 |
| Weather · 天气 | 降雨、玻璃水珠、云速、闪电、雨声和雷声 |
| City · 城市 | 双向列车、发车、楼顶红灯、窗光、动画和屏幕亮度 |
| Screens · 大屏 | 轮播或固定海报，更换五张轮播图、曲面屏和右侧大屏 |

环境音默认关闭。浏览器中按 **H** 隐藏或恢复控制栏，按 **Esc** 关闭面板。人物默认是晚读，关闭「显示人物」可保留空房间。

![D.Va 坐在窗边，列车接近弯道](docs/dva.jpg)

## English quick start

Extract the archive and open `wallpaper/index.html` in a recent Chromium browser. For Wallpaper Engine, open `wallpaper/project.json` in the editor. Enable **Show desktop controls** in the wallpaper properties to display the dock. Change the language in the first row of **Settings**. Use the host properties for persistent changes in Wallpaper Engine.

Try **Room → Character**, **City → Send train** or **Screens → Curved screen**. The lamp has separate lit and unlit renders for each character. The clock displays local time. Rain and thunder are synthesized locally and muted by default.

## 渲染与开发

仓库提供网页壁纸源码、横竖屏渲染图层、场景数据和离线导出工具。房间与城市使用 Blender 分层渲染，浏览器负责合成、视差、列车、车流、玻璃水滴和广告屏。原始 Blender 工程未放入仓库。

| 路径 | 用途 |
| --- | --- |
| [wallpaper/runtime.js](wallpaper/runtime.js) | 控件、语言、宿主属性、人物图层、雨滴模拟和环境音 |
| [wallpaper/night.js](wallpaper/night.js) | 轨道车投影、交通、屋顶灯、云层和时钟 |
| [wallpaper/billboards.js](wallpaper/billboards.js) | 曲面显示、海报切换和环境反光 |
| [wallpaper/assets](wallpaper/assets) | 横屏和竖屏各自的相机图层及照明遮罩 |
| [tools](tools) | 离线渲染、合成雨声、静态校验和浏览器测试 |

导出视频需要 Node.js 20 或更新版本、Playwright、Chromium 和支持 libx264 的 FFmpeg。在仓库根目录运行以下命令。只运行静态检查时直接执行 `node tools/verify.cjs` 即可。

```sh
npm install
npx playwright install chromium
npm test
npm run test:browser
```

| 命令 | 输出 |
| --- | --- |
| `node tools/render.cjs p --proof` | 先出竖屏校样，换成 `d` 可看横屏 |
| `npm run export:portrait` | 两个角色各一条 40 秒竖屏视频、手机壁纸和 4∶5 封面 |
| `npm run export:landscape` | 两个角色各一条 40 秒横屏视频和桌面壁纸 |
| `npm run export:shorts` | 20 秒横竖屏短片，窗帘拉合时切换角色 |
| `npm run export:audio` | 给已经导出的静音视频加入立体声雨声，保留原视频 |

按需选择画幅，等视频生成完再运行音频命令。默认输出在 `output/`，重复导出会覆盖同名文件。可用 `CHROME_PATH` 指定本机 Chrome，用 `FFMPEG` 指定 FFmpeg 可执行文件。离线导出固定为每秒 30 帧，时钟固定在 23:47。

## 授权

代码使用 [MIT 许可证](LICENSE)。美术素材、角色形象和标识的使用范围见 [素材说明](ASSETS.md)。This is an unofficial fan project. The MIT license applies to the software. See [asset credits and scope](ASSETS.md) for visual assets.
