# 发布到 GitHub

> 本机已装好 Git 2.56 与 GitHub CLI 2.106，仓库已初始化并完成首次提交。
> 唯一未完成的是 **push**：从这台机器访问 `github.com:443` 不通（超时），
> 但 `api.github.com`、`codeload.github.com`、`objects.githubusercontent.com` 都是通的。
> 也就是说：**只是主域被墙，换成能连上的网络即可推送。**

## 一、先确认能连上

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://github.com
# 期望输出 200 或 301；如果是 000 或超时，先解决网络（代理 / VPN / 换网络）
```

## 二、登录（二选一）

**方式 A · 浏览器授权（推荐）**

```bash
gh auth login
# 依次选择：GitHub.com → HTTPS → Login with a web browser
# 复制终端给的一次性代码，在浏览器里粘贴授权
```

**方式 B · 用 Personal Access Token**

去 https://github.com/settings/tokens 生成一个 classic token，勾选 `repo` 与 `workflow`，然后：

```bash
echo "你的token" | gh auth login --with-token
```

## 三、建仓并推送

```bash
cd reelcode

# 建远程仓库（private 改成 --public 就是公开仓库）
gh repo create reelcode --public --source=. --remote=origin --push
```

它会自动：创建仓库 → 设置 origin → 推送 main 分支。

如果你更喜欢手动：

```bash
git remote add origin https://github.com/<你的用户名>/reelcode.git
git push -u origin main
```

## 四、推送前建议先做的事

### 1. 修正提交作者

当前提交的作者是占位符。换成你自己：

```bash
git config user.name  "你的名字"
git config user.email "你的邮箱"
git commit --amend --reset-author --no-edit
```

### 2. 确认没有个人素材

```bash
git ls-files | grep -Ei "\.(mp4|mov|m4a|wav)$"
```

正常情况下应该**没有输出**——`.gitignore` 已经挡住了媒体文件。
如果输了你的口播原片或成片，先 `git rm --cached <文件>` 再提交。

### 3. 补仓库元信息

在 GitHub 仓库页面的 About 里填：

- Description：`Local-first, plugin-based vertical video pipeline — JSON timeline → MP4`
- Topics：`video` `ffmpeg` `tiktok` `remotion` `local-first` `plugin`

## 五、如果 GitHub 一直连不上

`gitee.com` 与 `api.github.com` 都是通的，可以先推到 Gitee 做镜像：

```bash
git remote add gitee https://gitee.com/<你的用户名>/reelcode.git
git push -u gitee main
```

同时可以在 GitHub 网页端用 **Import repository** 从 Gitee 导入
（GitHub 服务端自己去拉，不受你这台机器的网络限制）。

## 六、之后每次推送

```bash
git add -A
git commit -m "feat: ..."
git push
```
