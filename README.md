# 凝然媒体播放器

[中文](README.md) | [English](README_EN.md)

凝然媒体播放器是一款适用于 Windows 的本地媒体查看工具，可在同一个应用中浏览视频、图片、音频和 PDF 文件。

## 下载与安装

1. 打开本项目的 [Releases](https://github.com/2vkm2njr2y-droid/Media-Helper/releases) 页面。
2. 下载最新版本的 `Ningran-Media-Player-版本号-Setup.exe`。
3. 双击安装程序，按提示选择语言和安装位置。

Release 同时提供 `SHA256SUMS.txt` 校验文件，可用于确认下载的安装程序是否完整。

## 已支持的功能

- 打开文件夹后，右侧会列出该文件夹中所有支持的视频、图片、音频和 PDF（不读取子文件夹）。
- 右上角下拉菜单可筛选类型；切换分类后会自动打开该分类中的第一个文件。
- 视频可播放、暂停、静音和全屏；鼠标悬停在进度条上会显示相应时刻的画面预览。
- 图片可双击放大；放大后按住鼠标左键可拖动图片；滚轮切换上一张或下一张；按住 Ctrl 再滚动可缩放。
- 音频播放结束后会自动继续播放列表中的下一项。
- PDF 支持连续翻页、左侧目录跳转和内容搜索。
- 安装程序支持简体中文和英文，并可创建桌面与开始菜单快捷方式。

支持 MP4、MKV、AVI、MOV、WebM、M4V、JPG、JPEG、PNG、GIF、WebP、BMP、SVG、MP3、WAV、FLAC、M4A、AAC、OGG 和 PDF 等常见格式。部分视频和音频能否播放取决于系统支持的解码格式。

## 从源码运行

请先安装 Node.js 和 pnpm，然后在项目目录中运行：

```powershell
pnpm install
pnpm start
```

## 构建 Windows 安装包

```powershell
pnpm install
pnpm build
```

构建完成后，安装包会生成在 `installer/1.0.3` 目录中。该目录属于构建产物，不会提交到源码仓库。

## 主要源码

- `main.js`：应用窗口、菜单和文件打开处理。
- `preload.js`：应用页面与本地功能之间的安全连接。
- `renderer.js`、`index.html`、`style.css`：播放器界面与操作逻辑。
- `register-media.ps1`、`unregister-media.ps1`：Windows 文件打开方式的添加与移除。
- `build/installer.nsh`：安装程序配置。

## 当前版本

v1.0.3
