# 风眠镇 · Windvale

在支持 WebGL 2 的桌面浏览器中双击打开 `dist/Windvale.html`。模型、动画波场、Three.js 和界面均已嵌入，离线可用。`dist/Windvale.png` 是相同默认机位的浏览器截图。

鼠标拖动旋转，滚轮缩放，右键拖动平移。触屏支持单指旋转、双指缩放或平移。「视角」可切换至面包店、绿窗住宅、山顶城堡、临江露台、江面和鸟瞰。「漫游」用 47 秒从椴树下的面包店走向江边。按 `R` 复位，按 `F` 切换全屏。

## 编辑美术资产

用 Blender 5.2 LTS 打开 `blender/Windvale.blend`。在大纲视图中查找下列对象或集合。长度单位为米。

| 名称 | 可编辑内容 |
| --- | --- |
| `Boulangerie Group` | 面包店、曲面瓦顶、遮阳棚、百叶窗及墙面花藤 |
| `Wintergarden Group` | 弧顶绿窗住宅、内凹拱廊、带侧窗的凸窗、铜绿雨篷、室内搁架与窗帘 |
| `Millers_Tower Group` | 石砌圆塔、分段锥瓦、环形平台及塔下摊位 |
| `Highgarden_Castle Group` | 城堡主楼、下层门楼、露天拱廊、瞭望塔、扶壁和城垛 |
| `Linden Group`、`TreeKit*` | 前景椴树、林地树种和远景简化网格。树种原型默认在视口隐藏，可在大纲中打开 |
| `River_Surface_Water`、`Cascade*` | 贴合岸线的江面网格、两张已打包的波场图集和五股沿崖瀑布 |
| `TerraceSeat` | 河边石栏上的角色原点 |

### 加入自己的角色

在 Blender 大纲中选中空对象 `TerraceSeat` 即可定位。将摆好坐姿的角色根节点设为其子级，把角色的坐姿接触点对齐原点。Blender 世界坐标为 `(10.77, -7.42, 0.78)`，导出后的 Three.js 坐标为 `(10.77, 0.78, 7.42)`。挂点的 Three.js 局部 `+Z` 指向江面，`+Y` 朝上。需要从代码加载模型时，场景就绪后可使用 `window.windvale.characterAnchor.add(character.scene)`。当前导出脚本针对静态姿态。

### 将 Blender 编辑发布到本地 HTML

在 `scenes/windvale` 目录打开 PowerShell。以下命令读取已保存的 Blender 工程，更新 `assets/` 并构建网页。

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe'
& $blender -b blender/Windvale.blend --python-exit-code 1 -P blender/export_web.py
npm ci
npm run build
```

`blender/town.py` 是程序化建模入口。若修改了生成代码，运行以下命令会重新生成并覆盖 `blender/Windvale.blend` 与 `assets/`。手工调整过的工程请先另存。

```powershell
& $blender -b --factory-startup --python-exit-code 1 -P blender/town.py
npm run build
```

## 实时场景

`blender/water.py` 在 Blender 中生成江面与瀑布网格，烘焙主波和局部涟漪的高度与坡度。两张图集各含 48 帧，可在 Blender 材质预览中播放主波。浏览器中的 `src/river.js` 对帧间波形插值，按视角渲染倒影，并给船头、船尾和船侧提供相同的主波水位。

`blender/finishes.py` 为灰泥、石材、屋瓦和木材生成表面纹理，并把窗洞、檐底等部位的环境遮蔽烘焙进资产。积云的受光与体积起伏由 `blender/clouds.py` 离线绘制，随天空缓慢移动。

`src/blender-assets.js` 负责导入、静态建筑合批及树林实例化。`src/main.js` 管理相机、灯光和交互。石板路、江岸、远山、铁路桥、园艺、街头陈设及小船在浏览器中组装。
