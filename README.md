# 狂背单词 - GitHub Pages

这是一个纯静态网站，无需安装依赖，也无需构建。仓库中的 `index.html` 就是网站入口。

## 发布到 GitHub Pages

1. 在 GitHub 新建一个仓库。
2. 将本目录中的全部文件上传到仓库的 `main` 分支。
3. 打开仓库的 `Settings` → `Pages`。
4. 在 `Build and deployment` 中将 `Source` 设为 `GitHub Actions`。
5. 打开仓库的 `Actions` 页面，等待 `Deploy static site to GitHub Pages` 完成。

发布地址通常为：

```text
https://你的用户名.github.io/仓库名/
```

`.github/workflows/pages.yml` 会在每次推送到 `main` 后自动部署。

## 使用普通分支部署

如果不想使用 GitHub Actions，也可以在 `Settings` → `Pages` 中选择：

- `Source`: `Deploy from a branch`
- `Branch`: `main`
- 目录: `/ (root)`

仓库已包含 `.nojekyll`，因此 GitHub Pages 不会使用 Jekyll 处理静态文件。

## 本地预览

在本目录运行：

```bash
python -m http.server 8000
```

然后访问 `http://localhost:8000/`。Service Worker 需要 HTTPS 或 localhost 才能生效。

## 注意事项

- 学习进度、自建短语和自定义背景保存在当前浏览器的本地存储与 IndexedDB 中。
- 更换浏览器、清理站点数据或使用无痕模式不会自动同步数据；请先使用设置中的进度导出功能备份。
- 修改网站代码后，应同步更新 `sw.js` 中的 `CACHE_NAME`，避免用户继续使用旧缓存。

