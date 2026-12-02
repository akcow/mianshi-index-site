<div align="center">

<img src="https://raw.githubusercontent.com/akcow/m-bar/main/docs/assets/banner.png" alt="M Bar" width="100%">

<h3>M Bar · 跨行业面经题库 —— 线上站点</h3>

<p>这个仓库只有 Hugo 构建出来的静态页面，没有源码，也没有题库数据。<br>
每次发布由源码仓库的 <code>python -m pipeline.publish --github</code> 整体覆盖。</p>

<p>
  <a href="https://wbapp-2ie2jwru8ob14apeq8byst.app.workbuddy.host/?sharecode=OHXF4LSUEV">主站（功能完整）</a> ·
  <a href="https://github.com/akcow/m-bar">源码与文档</a> ·
  <a href="https://github.com/akcow/m-bar/issues/new?template=interview.yml">投稿面经</a> ·
  <a href="https://github.com/akcow/m-bar/issues/new?template=feedback.yml">报错 / 建议</a>
</p>

<p><b>这里是只读镜像。</b>题库接口在 WorkBuddy 的域上，跨域被拦，所以这份构建把登录、云库投稿、收藏都关掉了；
要登录、投稿、保存练习进度，请走上面的主站。</p>

</div>

把散在牛客、GoClub、小红书、群聊截图里的面经，整理成可检索、可练习、可溯源的题库。不转载原文，只提取「面试官问了什么」，再为每道题补上踩分点、扩展知识和追问链。

## 在这里能做什么

- **浏览**：按公司、岗位、领域三种入口进题库，搜索框支持题目、公司、岗位、考点。
- **投稿**：站点上的「投稿」页可以匿名提交面经或截图，也可以用 GitHub 表单。
- **报错**：某道题答得不对、分类放错、页面打不开，欢迎开 issue 指出来。

## 别在这里改代码

`q/` `s/` `c/` `r/` `t/` 下全是生成物，改了下次发布就会被覆盖。源码、模板、管道都在 [akcow/m-bar](https://github.com/akcow/m-bar)。

## 生成方式

```bash
git clone https://github.com/akcow/m-bar.git
python -m pipeline.publish --github
```
