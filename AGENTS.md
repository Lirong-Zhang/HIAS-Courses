# 项目维护约定

完成并验证课表修改后，默认提交并推送至 `origin/main`，以触发 GitHub Pages 发布。

仅当用户明确要求仅本地修改、暂不发布或不推送时，才跳过推送。

## 网页和个人内容分开维护

- 仓库和 Pages 公开。只提交应用、通用工具、公开课表及经过校验的 updates.json 密文。禁止提交个人日程明文、私钥、配对码、私人链接、截图、日历文件或备份。提交信息也不写日程内容。只暂存需要的文件，私人文件留在忽略目录 `.private/`。
- 用户让助手代改时，默认单向加密同步。先核对远端 main 和本地 updates.json，不能覆盖未拉取的批次。运行 `node sync.cjs list YYYY-MM-DD` 或查标题。手机手写的内容不会回传，不能从本机推断手机现状。
- 先将变更数组保存为 .private 下的 JSON。追加备注使用 op 为 note，填 id、text 及可选 priority（0 普通、1 重要、2 紧急）。edit 按 id 和 fields 改字段，remove 按 id 删除。event 和 task 的 fields 含唯一 id、title、date 及可选 start、end、location 等。course 的 fields 含唯一 series、title、term、weekday（周一为 1）、weeks、periodFrom 和 periodTo。字段见 changes.js。时刻统一用北京时间。
- 用 `node sync.cjs push .private/changes.json` 在本机追加加密批次。依次运行 `node sync.cjs check` 和 `node --test`。只发布 updates.json 即可，数据更新无需改应用版本号。核对线上密文文件与本地一致。不要在对话或日志打印密钥，也不要重新初始化配对。密钥缺失时应先找回原有 .private 目录。旧版单次链接工具 schedule.cjs 仍可按需使用。
- 更新应用本体时一起递增 app.js 中的 APP_VER 和 sw.js 缓存版本。核对离线资源清单并复测移动端。updates.json 必须通过网络检查，不能加入应用缓存。
