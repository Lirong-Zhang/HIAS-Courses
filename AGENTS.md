# 项目维护约定

完成并验证课表修改后，默认提交并推送至 `origin/main`，以触发 GitHub Pages 发布。

仅当用户明确要求仅本地修改、暂不发布或不推送时，才跳过推送。

## 网页和个人内容分开维护

- 仓库与 Pages 公开。只提交网页、通用工具和公开课表。不得把个人增量、专属链接、截图、日历文件或备份写入网页、文档、提交消息或 Git。私人文件放在忽略目录 `.private/`。
- 用户要求代改个人日程时，生成预览链接交给用户在手机确认，无需改站点或推送。手机手动数据以最新导出为准，不能从公开课表推断已同步。
- 在项目目录运行 `node schedule.cjs list YYYY-MM-DD [备份.json]` 核对编号。把变更数组保存到 `.private/`，用 `node schedule.cjs link .private/changes.json [备份.json]` 生成链接。操作类型和字段见 changes.js。追加备注用 note，填 id 和 text，可选 priority 0/1/2。新增日程和待办用 event/task，fields 含唯一 id、title、date 和可选时间地点。新课用 course，fields 含唯一 series、title、term、weekday（周一为 1）、weeks、periodFrom 和 periodTo。
- 更新应用时一起递增 app.js 中的 APP_VER 和 sw.js 缓存版本，并核对离线资源清单。运行 `node --test` 并复核移动端。只暂存确认可发布的文件。
