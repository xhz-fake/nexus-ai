from __future__ import annotations

import re
from datetime import datetime, timedelta

from .database import get_conn, now_iso


def _ago(days: int = 0, hours: int = 0, minutes: int = 0) -> str:
    return (datetime.now() - timedelta(days=days, hours=hours, minutes=minutes)).replace(microsecond=0).isoformat()


def _plain(html: str) -> str:
    text = re.sub(r"<[^>]+>", " ", html)
    return re.sub(r"\s+", " ", text).strip()


def _excerpt(html: str, size: int = 96) -> str:
    text = _plain(html)
    return text[:size] + ("…" if len(text) > size else "")


ROADMAP = """
<h1>Q4 产品路线图与发布策略</h1>
<p><strong>文档状态：</strong>内部评审中 · <strong>负责人：</strong>林知远 · <strong>更新时间：</strong>今天 10:24</p>
<p>本季度产品工作的核心不是堆叠功能，而是把「知识可信」做成可感知、可度量、可复用的产品能力。团队将围绕检索质量、协同生产和企业治理三条主线推进。</p>
<h2>一、本季度核心目标</h2>
<p>将 RAG 问答的 Context Recall 从 78.1% 提升到 85% 以上，同时把首次有效回答时间控制在 2 秒以内。所有上线能力必须附带评测集、灰度方案与回滚路径。</p>
<ul>
  <li><p><strong>知识接入：</strong>完成 PDF 表格、扫描件与网页链接的统一解析。</p></li>
  <li><p><strong>检索增强：</strong>上线查询改写、混合召回和交叉重排的默认组合。</p></li>
  <li><p><strong>协同生产：</strong>支持多人实时编辑、评论和版本回滚。</p></li>
</ul>
<blockquote><p>衡量标准：每一个“感觉更好”的体验，都必须能落到一组可复现的评测数字上。</p></blockquote>
<h2>二、发布节奏</h2>
<p>10 月中旬完成内部 Dogfooding，10 月底进入三家种子客户灰度，11 月中旬根据检索失败样本进行一次集中调优，12 月初正式发布。</p>
<ol>
  <li><p>第 1–2 周：知识接入链路封板，完成 500 份真实文档压测。</p></li>
  <li><p>第 3–4 周：开放检索实验室与评测报告，建立策略准入机制。</p></li>
  <li><p>第 5–6 周：上线协同编辑器与 AI 写作助手，验证内容生产效率。</p></li>
</ol>
<h2>三、关键协同事项</h2>
<p>研发负责检索链路的可观测性，产品负责失败样本归因，客户成功团队需要每周回流不少于 30 条真实问题。所有跨团队阻塞项在周会前进入风险看板。</p>
<h3>验收清单</h3>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="true"><p>完成评测基线与命名规范</p></li>
  <li data-type="taskItem" data-checked="true"><p>确认灰度客户名单</p></li>
  <li data-type="taskItem" data-checked="false"><p>补齐 PDF 表格解析的回归用例</p></li>
  <li data-type="taskItem" data-checked="false"><p>完成协同编辑并发压测</p></li>
</ul>
<h2>四、风险与应对</h2>
<p><strong>风险一：</strong>长文档解析质量不稳定。应对方式是建立按文件类型分层解析指标，并对低置信度页面进入人工复核队列。</p>
<p><strong>风险二：</strong>多人协作产生内容冲突。应对方式是采用实时同步、版本快照与可回滚历史，并保留每一次 AI 建议的应用记录。</p>
""".strip()

CUSTOMER_STORY = """
<h1>客户成功故事 · 智造集团</h1>
<p><strong>行业：</strong>高端装备制造 · <strong>场景：</strong>售后工程师知识问答 · <strong>上线周期：</strong>6 周</p>
<h2>业务挑战</h2>
<p>智造集团拥有超过 12,000 份设备手册、工单记录与售后政策，工程师查找一条故障处理信息平均需要 8.6 分钟，且不同区域的回答口径不一致。</p>
<h2>解决方案</h2>
<p>基于 Nexus AI 建立统一的设备知识空间，将手册、历史工单和培训材料进行结构化切分，并通过混合检索和引用溯源把可信答案直接送到工程师工作台。</p>
<ul>
  <li><p>接入 6 类设备文档，自动生成 42,000 个知识片段。</p></li>
  <li><p>在检索前执行区域与产品线权限过滤。</p></li>
  <li><p>将高频问法和人工认证答案沉淀为评测集。</p></li>
</ul>
<h2>量化成效</h2>
<p>上线 8 周后，工程师平均检索时间从 8.6 分钟降至 42 秒，首次解决率提升 17%，新员工达到独立处理工单水平的时间缩短 31%。</p>
<blockquote><p>“我们不缺文档，缺的是在正确时刻找到正确那段话的能力。” —— 智造集团服务数字化负责人</p></blockquote>
<h2>下一步</h2>
<p>双方计划将知识问答能力延伸至现场移动端，并接入设备实时遥测数据，形成“状态感知—知识解释—处置建议”的闭环。</p>
""".strip()

EVALUATION_DOC = """
<h1>RAG 评测方法与指标说明</h1>
<p>本文定义企业知识库问答的评测口径、样本构建方式与策略准入标准，适用于产品、算法和交付团队。</p>
<h2>一、为什么需要评测</h2>
<p>基础 RAG 很容易在演示中看起来正确，但在真实业务中会被术语差异、表格解析、多跳问题和上下文丢失击穿。评测的目标是让策略变化可比较、可复现、可解释。</p>
<h2>二、核心指标</h2>
<ul>
  <li><p><strong>Context Recall：</strong>人工标注的标准证据片段中，被检索结果覆盖的比例。</p></li>
  <li><p><strong>Context Precision：</strong>召回片段里真正与问题相关的比例。</p></li>
  <li><p><strong>Answer Accuracy：</strong>答案相对标准答案的语义正确率。</p></li>
  <li><p><strong>Faithfulness：</strong>答案中的关键陈述能够被引用片段支持的比例。</p></li>
</ul>
<h2>三、测试集构建</h2>
<p>测试集由真实用户问题、点踩反馈和业务专家补充三类来源构成。每条用例需要包含问题、标准答案、证据片段、难度和业务属性。</p>
<h2>四、策略准入</h2>
<p>新策略必须在固定测试集上将 Context Recall 提升至少 3 个百分点，且 Faithfulness 不得下降超过 1 个百分点，P95 延迟不得高于 2.5 秒。</p>
""".strip()

SECURITY_DOC = """
<h1>企业 AI 安全与合规基线</h1>
<p>本基线适用于所有接入企业知识的 AI 应用，覆盖数据分级、身份权限、模型调用、日志审计与应急响应。</p>
<h2>一、数据分级</h2>
<p>企业数据按公开、内部、机密、绝密四级管理。机密及以上数据不得进入未经批准的外部模型端点。</p>
<h2>二、权限控制</h2>
<p>检索服务必须在查询前注入用户身份和知识库 ACL。禁止采用“先召回再删除”的过滤方式，防止敏感内容进入中间缓存。</p>
<h2>三、模型调用</h2>
<p>所有外部模型调用必须通过统一网关，记录模型、提示词版本、输入 token、输出 token 与耗时。敏感字段应在网关层完成脱敏。</p>
<h2>四、审计与应急</h2>
<p>所有文档访问、AI 建议应用、权限变更和版本回滚写入审计日志，保留至少 90 天。数据泄露事件需在 30 分钟内上报安全响应中心。</p>
""".strip()

BRAND_DOC = """
<h1>2026 品牌内容规范</h1>
<p><strong>品牌主张：</strong>让知识成为生产力。所有对外内容应清晰、可信、具体，并优先使用可验证的场景和指标。</p>
<h2>语言原则</h2>
<ul>
  <li><p>避免“颠覆”“最强”“唯一”等绝对化措辞。</p></li>
  <li><p>技术能力必须绑定具体场景，不只描述模型参数。</p></li>
  <li><p>使用主动语态，句子控制在 35 个汉字以内。</p></li>
</ul>
<h2>命名规范</h2>
<p>正式产品名称为 Nexus AI，中文品牌名称为「知枢」。首次出现时使用完整中文英文名称，后续可单独使用 Nexus AI。</p>
<h2>案例引用</h2>
<p>客户名称、业务数据和效果指标对外使用前必须取得书面授权。未经授权的案例只能以行业和规模进行匿名化描述。</p>
""".strip()

MEETING_DOC = """
<h1>产品周会纪要 · 10 月第 4 周</h1>
<p><strong>参会人：</strong>林知远、张三、李四、王五 · <strong>记录人：</strong>张三</p>
<h2>本周进展</h2>
<ul>
  <li><p>完成混合检索与 Rerank 的默认策略配置。</p></li>
  <li><p>协同编辑器进入联调阶段，实时同步与 AI 面板已打通。</p></li>
  <li><p>完成 120 条售后问答评测，Context Recall 达到 85.6%。</p></li>
</ul>
<h2>关键决策</h2>
<p>协同编辑首版采用“服务端权威状态 + 版本快照”方案，先验证多人编辑和 AI 工具调用闭环；正式版再评估迁移至 Yjs/CRDT。</p>
<h2>待办事项</h2>
<ol>
  <li><p>张三：补齐协同时的网络断线重连测试。</p></li>
  <li><p>李四：完成 Function Calling 工具审计日志。</p></li>
  <li><p>王五：补充权限矩阵与安全说明。</p></li>
</ol>
""".strip()


def seed_editor_documents() -> None:
    now = now_iso()
    docs = [
        ("Q4 产品路线图与发布策略", ROADMAP, 1, "产品规划", "rocket", "#3767f5", 1, _ago(days=2), _ago(minutes=8)),
        ("客户成功故事 · 智造集团", CUSTOMER_STORY, 1, "客户案例", "sparkles", "#0ea5a4", 0, _ago(days=3), _ago(hours=1)),
        ("RAG 评测方法与指标说明", EVALUATION_DOC, 1, "技术方法", "gauge", "#7559f4", 1, _ago(days=5), _ago(hours=3)),
        ("企业 AI 安全与合规基线", SECURITY_DOC, 1, "规范制度", "shield-check", "#d4a12a", 0, _ago(days=7), _ago(days=1)),
        ("2026 品牌内容规范", BRAND_DOC, 2, "品牌市场", "megaphone", "#d65e8c", 0, _ago(days=9), _ago(days=2)),
        ("产品周会纪要 · 10 月第 4 周", MEETING_DOC, 1, "会议纪要", "clipboard-list", "#e77c3e", 0, _ago(days=10), _ago(days=1)),
    ]
    with get_conn() as conn:
        for title, html, owner_id, folder, icon, color, starred, created_at, updated_at in docs:
            word_count = len(_plain(html))
            cur = conn.execute(
                """INSERT INTO editor_documents(title,excerpt,content_html,owner_id,folder,icon,color,status,word_count,version,is_starred,created_at,updated_at)
                   VALUES (?,?,?,?,?,?,?,'synced',?,1,?,?,?)""",
                (title, _excerpt(html), html, owner_id, folder, icon, color, word_count, starred, created_at, updated_at),
            )
            doc_id = cur.lastrowid
            for user_id, role in [(1, "owner"), (2, "editor"), (4, "commenter")]:
                conn.execute(
                    "INSERT INTO editor_document_members(doc_id,user_id,role,last_active) VALUES (?,?,?,?)",
                    (doc_id, user_id, role, updated_at),
                )
            conn.execute(
                "INSERT INTO editor_revisions(doc_id,content_html,label,created_by,version,created_at) VALUES (?,?,?,?,?,?)",
                (doc_id, html, "当前版本", 1, 1, updated_at),
            )
            if doc_id == 1:
                older = html.replace("将 RAG 问答的 Context Recall 从 78.1% 提升到 85% 以上", "将 RAG 问答的 Context Recall 从 78.1% 提升到 82% 以上")
                conn.execute(
                    "INSERT INTO editor_revisions(doc_id,content_html,label,created_by,version,created_at) VALUES (?,?,?,?,?,?)",
                    (doc_id, older, "产品评审前", 2, 1, _ago(days=1, hours=2)),
                )
                conn.execute(
                    "INSERT INTO editor_revisions(doc_id,content_html,label,created_by,version,created_at) VALUES (?,?,?,?,?,?)",
                    (doc_id, older.replace("内部评审中", "草稿"), "AI 初稿", 1, 1, _ago(days=2, hours=4)),
                )
