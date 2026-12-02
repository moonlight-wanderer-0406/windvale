# 风眠镇 · Windvale

在支持 WebGL 2 的浏览器中打开 `dist/Windvale.html` 即可游览。Three.js、几何生成代码、材质和着色器均在文件内，离线也能打开。

- 鼠标拖动旋转，滚轮缩放，右键拖动平移。触屏上可用单指旋转，双指缩放或平移。
- 「视角」可前往面包店、临江露台、江面和鸟瞰镜头。「漫游」播放缓慢移动的镜头，拖动场景即可接管。
- `R` 恢复默认视角，`F` 切换全屏。

## 从源码构建

在本目录执行下列命令。构建会生成 `dist/Windvale.html`。

```sh
npm ci
npm run build
```

`src/main.js` 定义渲染、灯光、相机和交互。`architecture.js`、`terrain.js`、`garden.js`、`landscape.js` 分别生成建筑、近岸地形、花园与角色、远山和天幕。`river.js` 定义实时镜像与波面，并向小船提供同一组波形的高度采样。
