from __future__ import annotations

import json
from datetime import datetime, timedelta

from .database import embed_text, get_conn, hash_password, now_iso


def _iso(days_ago: int = 0, hours_ago: int = 0, minutes_ago: int = 0) -> str:
    return (datetime.now() - timedelta(days=days_ago, hours=hours_ago, minutes=minutes_ago)).replace(microsecond=0).isoformat()


def seed_database() -> None:
    now = now_iso()
    with get_conn() as conn:
        users = [
            ("admin", hash_password("123456"), "林知远", "admin@nexus.ai", "ADMIN", "#3767f5", "NORMAL", _iso(days_ago=280)),
            ("zhangsan", hash_password("123456"), "张三", "zhangsan@nexus.ai", "USER", "#0ea5a4", "NORMAL", _iso(days_ago=190)),
            ("lisi", hash_password("123456"), "李四", "lisi@nexus.ai", "USER", "#e97451", "NORMAL", _iso(days_ago=130)),
            ("wangwu", hash_password("123456"), "王五", "wangwu@nexus.ai", "USER", "#a855f7", "NORMAL", _iso(days_ago=90)),
        ]
        conn.executemany(
            "INSERT INTO users(username,password_hash,display_name,email,role,avatar_color,status,created_at) VALUES (?,?,?,?,?,?,?,?)",
            users,
        )

        kbs = [
            ("产品与技术文档", "产品规格、API 文档、版本说明与故障排查知识，是研发和售前的统一事实源。", "boxes", "#3767f5", "产品研发", "organization", 1, 48, 12680, 2864700000, 96, "healthy", "hybrid-rerank", "text-embedding-v4", _iso(days_ago=240), _iso(hours_ago=2)),
            ("客户服务知识库", "覆盖售前咨询、售后支持、SLA 与退换货流程，为一线客服提供可信答案。", "headset", "#0ea5a4", "客户服务", "organization", 1, 32, 8942, 1639400000, 94, "healthy", "hybrid-rerank", "text-embedding-v4", _iso(days_ago=220), _iso(hours_ago=1)),
            ("人力资源政策", "员工手册、薪酬福利、绩效与假勤制度，权限仅向正式员工开放。", "users", "#e77c3e", "组织与人才", "restricted", 1, 26, 5124, 987300000, 91, "healthy", "hybrid", "text-embedding-v4", _iso(days_ago=180), _iso(hours_ago=5)),
            ("合规与风控中心", "面向法务与安全团队的内控规范、数据合规要求和审计依据。", "shield-check", "#d4a12a", "风险合规", "restricted", 1, 18, 3680, 762100000, 98, "healthy", "hybrid-rerank", "text-embedding-v4", _iso(days_ago=160), _iso(days_ago=1)),
            ("品牌与市场资产", "品牌指南、产品叙事、案例与视觉资产，支撑市场内容高效生产。", "megaphone", "#d65e8c", "品牌市场", "organization", 1, 21, 2980, 3412800000, 89, "syncing", "semantic", "text-embedding-v4", _iso(days_ago=130), _iso(minutes_ago=12)),
            ("项目管理办公室", "项目模板、交付方法论、里程碑复盘和跨团队协作规范。", "folder-kanban", "#5276a8", "项目管理", "organization", 1, 15, 2240, 528700000, 87, "healthy", "hybrid", "text-embedding-v4", _iso(days_ago=100), _iso(days_ago=2)),
        ]
        conn.executemany(
            """INSERT INTO knowledge_bases(name,description,icon,color,category,visibility,owner_id,document_count,chunk_count,size_bytes,quality_score,status,retrieval_mode,embedding_model,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
            kbs,
        )

        memberships = [
            (1, 1, "owner"), (2, 1, "owner"), (3, 1, "owner"), (4, 1, "owner"), (5, 1, "owner"), (6, 1, "owner"),
            (1, 2, "editor"), (2, 2, "editor"), (5, 2, "viewer"),
            (2, 3, "viewer"), (3, 3, "viewer"),
            (1, 4, "viewer"), (2, 4, "viewer"), (4, 4, "viewer"),
        ]
        conn.executemany("INSERT INTO kb_members(kb_id,user_id,role) VALUES (?,?,?)", memberships)

        docs = [
            (1, "GTE-3000 产品规格说明书.pdf", "pdf", 8452000, "ready", 186, 84, "旗舰智能网关的硬件规格、接口定义与部署边界", 1, _iso(days_ago=110), _iso(days_ago=4)),
            (1, "开放平台 API 接入指南 v4.2.docx", "docx", 1546000, "ready", 128, 52, "鉴权、消息结构、限流、错误码与最佳实践", 1, _iso(days_ago=88), _iso(days_ago=3)),
            (1, "GTE 系列故障排查手册.pdf", "pdf", 5630000, "ready", 214, 96, "从告警定位到恢复的标准化排查路径", 1, _iso(days_ago=72), _iso(days_ago=2)),
            (1, "版本发布说明 2026-Q3.md", "md", 186000, "ready", 34, 1, "Q3 版本能力、兼容性变化与升级建议", 1, _iso(days_ago=42), _iso(days_ago=2)),
            (1, "边缘设备数据采集白皮书.pdf", "pdf", 12400000, "processing", 0, 64, "多协议网关的数据采集架构", 2, _iso(hours_ago=3), _iso(minutes_ago=18)),
            (2, "客户服务标准话术库.docx", "docx", 967000, "ready", 72, 38, "服务沟通规范、场景话术与升级路径", 1, _iso(days_ago=95), _iso(days_ago=8)),
            (2, "GTE 系列售后与保修政策.pdf", "pdf", 2180000, "ready", 58, 24, "保修期限、售后范围、备件与寄修流程", 1, _iso(days_ago=90), _iso(days_ago=1)),
            (2, "退换货与维修流程.md", "md", 94000, "ready", 26, 1, "退换货判定、时效与工单流转规则", 1, _iso(days_ago=84), _iso(days_ago=6)),
            (2, "常见问题 FAQ · 2026.pdf", "pdf", 3460000, "ready", 140, 61, "高频客户问题的标准解释口径", 1, _iso(days_ago=48), _iso(days_ago=5)),
            (2, "服务等级协议 SLA.pdf", "pdf", 1870000, "ready", 44, 18, "响应时效、可用性承诺与赔付标准", 1, _iso(days_ago=130), _iso(days_ago=14)),
            (3, "员工手册 2026.pdf", "pdf", 6720000, "ready", 156, 72, "组织文化、员工行为规范与基础福利", 1, _iso(days_ago=70), _iso(days_ago=7)),
            (3, "差旅与费用报销制度.docx", "docx", 628000, "ready", 48, 22, "差旅标准、审批与报销凭证要求", 1, _iso(days_ago=60), _iso(days_ago=9)),
            (3, "绩效管理指南.pdf", "pdf", 2930000, "ready", 82, 35, "目标设定、过程反馈与绩效校准", 1, _iso(days_ago=55), _iso(days_ago=11)),
            (4, "数据安全与隐私合规手册.pdf", "pdf", 3840000, "ready", 112, 48, "数据分级、访问控制、跨境与事件响应", 1, _iso(days_ago=52), _iso(days_ago=4)),
            (4, "供应商准入与尽职调查规范.pdf", "pdf", 2450000, "ready", 76, 36, "供应商风险评级、准入材料与复核周期", 1, _iso(days_ago=50), _iso(days_ago=12)),
            (5, "Nexus 品牌叙事与语调指南.pdf", "pdf", 4230000, "ready", 67, 28, "品牌定位、核心叙事、语言风格与禁用表达", 1, _iso(days_ago=44), _iso(days_ago=3)),
            (5, "企业客户案例集 2026.pptx", "pptx", 27800000, "ready", 92, 42, "六大行业的客户价值与落地成效", 2, _iso(days_ago=33), _iso(days_ago=1)),
            (6, "项目交付方法论 v3.pdf", "pdf", 3120000, "ready", 88, 44, "从立项到验收的标准化交付流程", 1, _iso(days_ago=35), _iso(days_ago=13)),
            (6, "项目复盘模板与示例.docx", "docx", 382000, "ready", 30, 14, "复盘会议议程、指标与改进项模板", 1, _iso(days_ago=31), _iso(days_ago=15)),
        ]
        conn.executemany(
            """INSERT INTO documents(kb_id,name,file_type,size_bytes,status,chunk_count,page_count,summary,uploaded_by,created_at,updated_at)
               VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            docs,
        )

        chunk_rows = [
            (1, 1, "GTE-3000 是面向中大型分支机构的旗舰智能网关，提供双千兆上行、8 路千兆交换口和双频 Wi-Fi 6。设备支持 2,000 台终端并发接入，整机转发性能为 18 Gbps，推荐部署在 200 至 1,000 人规模的办公场所。", 3, "1.1 产品定位", 0),
            (1, 1, "GTE-3000 的物理接口包括 2 个 2.5G SFP+ 光口、2 个千兆 WAN 口、8 个千兆 LAN 口，以及 1 个 USB-C 管理口。工作温度范围为 0°C 至 45°C，存储温度范围为 -20°C 至 70°C。", 9, "2.3 接口与工作环境", 1),
            (1, 2, "GTE-3000 的产品序列号可在设备底部铭牌或管理控制台的「系统信息」页面查看。序列号由 12 位字符组成，格式为 GTE3-XXXX-XXXX，报修时需一并提供购买凭证。", 6, "身份与序列号", 2),
            (1, 2, "开放平台 API 默认限流为每租户每分钟 600 次请求，短时突发上限为 1,200 次。调用方收到 HTTP 429 时应读取 Retry-After 响应头，并使用指数退避重试。批量导入任务建议使用异步任务接口，避免占用同步调用配额。", 31, "4.2 调用限流", 3),
            (2, 7, "GTE-3000 智能网关自签收之日起提供 36 个月整机保修。首 12 个月提供免费上门维修，第 13 至 36 个月提供返厂维修服务。保修期以购机发票或签收记录中较晚的日期开始计算。", 12, "二、保修期限", 4),
            (2, 7, "以下情况不在免费保修范围内：设备进水、跌落、雷击等非正常使用造成的损坏；未经授权拆机或改装；超出正常工作环境使用；耗材与随机附件自然损耗；无法提供有效购买凭证且序列号校验失败。付费维修前，服务工程师会提供报价并取得客户确认。", 13, "三、保修范围与除外责任", 5),
            (2, 7, "保修申请可通过客户服务中心或企业服务门户提交。标准受理时效为工作日 4 小时内响应，寄修设备签收后 3 个工作日内完成检测。若同型号设备在 12 个月内出现三次相同硬件故障，客户可申请整机换新。", 15, "四、售后流程", 6),
            (2, 8, "客户签收后 7 日内，产品保持完好且配件齐全的，可申请无理由退货。8 至 15 日内出现非人为性能故障的，可选择换货或维修。超过 15 日的订单按保修政策处理。定制配置产品不适用无理由退货。", 4, "1. 退换货判定", 7),
            (2, 9, "问：设备离线但指示灯正常怎么办？答：先确认上游光猫或交换机的链路状态，再登录管理控制台检查 WAN 口协商速率。若 WAN 口无 IP 地址，请检查 PPPoE 账号或 DHCP 模式配置，并尝试重启上联设备。", 18, "网络连接问题", 8),
            (2, 9, "问：如何备份 GTE-3000 的配置？答：在「系统维护 > 配置管理」中选择导出配置，系统会生成加密配置文件。建议在每次固件升级和策略调整前完成备份，并将文件保存在受控的运维文档库中。", 27, "设备维护问题", 9),
            (2, 10, "企业版服务等级协议承诺核心业务可用性不低于 99.95%。P1 级故障 15 分钟内响应、4 小时内恢复；P2 级故障 1 小时内响应、1 个工作日内恢复。若月度可用性未达到承诺，客户可依据服务协议申请服务积分补偿。", 5, "3. 服务承诺", 10),
            (2, 6, "处理客户投诉时，应先复述并确认客户诉求，再说明可执行的解决路径与预计时效。不得承诺超出政策范围的赔付或时限。涉及安全事件、监管投诉或媒体问询时，应立即升级至客户成功负责人和品牌公关团队。", 11, "投诉处理规范", 11),
            (1, 3, "GTE-3000 常见告警「WAN_LINK_DOWN」表示上行链路物理层中断。排查顺序为：检查光模块与光纤接口、确认对端端口状态、查看接口日志中的光功率异常、更换线缆或模块交叉验证。连续 5 分钟无法恢复时创建 P2 工单。", 22, "告警处理", 12),
            (1, 4, "v4.2.0 新增多租户策略模板、API 调用配额看板和批量设备升级能力。升级前需确认控制台版本不低于 v4.0.8，并预留至少 30 分钟维护窗口。回滚包仅在升级后 24 小时内可用。", 2, "版本升级说明", 13),
            (1, 5, "边缘设备数据采集采用南向多协议适配与北向 MQTT 上报架构。Modbus、OPC UA 和 BACnet 数据在边缘侧统一为时序模型，并支持断点续传和本地缓存 72 小时。", 18, "数据采集架构", 14),
            (3, 11, "员工入职满一年后享有 10 天带薪年假，此后每满一年增加 1 天，最高不超过 20 天。年假应在自然年度内使用，确因业务原因未休完的，经直属主管和人力资源部确认后可顺延至次年 3 月 31 日。", 24, "年假制度", 15),
            (3, 11, "员工每个自然年度享有 5 天全薪病假。连续病假超过 3 个工作日需提供二级及以上医疗机构出具的病假证明。病假申请应优先在考勤系统中提交，紧急情况下可在恢复工作后的 2 个工作日内补录。", 27, "病假制度", 16),
            (3, 12, "一线城市差旅住宿标准为每人每晚不超过 650 元，其他城市不超过 450 元。总监及以上岗位可上浮 20%。因会议或客户安排导致超标的，应在报销时附情况说明并经部门负责人审批。", 8, "差旅标准", 17),
            (3, 12, "费用报销需在费用发生后 30 日内提交，附合法有效发票、消费明细和审批记录。跨年度费用应在次年 1 月 15 日前完成报销，逾期需由财务负责人特批。", 14, "报销时效", 18),
            (3, 13, "绩效目标应遵循 SMART 原则，并在季度开始后的 10 个工作日内完成目标确认。季度中至少进行一次正式反馈。绩效结果由业务结果、能力表现和价值观行为三部分组成，校准会议重点检查跨团队评价一致性。", 9, "目标与评估", 19),
            (4, 14, "公司数据按公开、内部、机密和绝密四级分类。机密及以上数据不得存储在个人设备或未经批准的公网网盘中。访问机密数据需经过最小权限审批，所有下载、导出和外发操作均会写入审计日志。", 16, "数据分级", 20),
            (4, 14, "发生数据泄露事件时，发现人应在 30 分钟内报告安全响应中心，不得自行删除证据或在外部渠道传播。安全团队负责事件分级、遏制、取证和通知，法务团队评估监管申报义务，所有处置过程需形成完整记录。", 41, "事件响应", 21),
            (4, 14, "涉及个人信息跨境传输的场景，必须完成数据出境安全评估或订立标准合同，并开展个人信息保护影响评估。未经合规审批，不得通过境外 SaaS 工具处理客户个人信息。", 33, "跨境传输", 22),
            (4, 15, "供应商准入需完成营业执照与资质核验、网络安全问卷、数据保护评估和利益冲突申报。高风险供应商每年复核一次，中风险每两年复核一次，低风险每三年复核一次。", 12, "准入评估", 23),
            (5, 16, "Nexus 的品牌主张是「让知识成为生产力」。对外表达应清晰、可信、具体，避免使用「颠覆」「最强」「唯一」等绝对化措辞。技术能力必须绑定可验证的场景与指标。", 6, "品牌叙事", 24),
            (5, 16, "正式产品名称为 Nexus AI，不使用 NEXUS、NexusAI 等变体。中文品牌名称为「知枢」。在首次出现时应同时给出中英文名称，后续可单独使用 Nexus AI。", 9, "命名规范", 25),
            (5, 17, "某头部制造企业将设备手册、故障工单和售后政策统一接入 Nexus AI，一线工程师平均检索时间从 8.6 分钟降至 42 秒，首次解决率提升 17%。案例内容对外使用前需获得客户书面授权。", 14, "客户案例", 26),
            (6, 18, "标准交付分为立项、方案设计、实施、验收和运营五个阶段。每个阶段必须设置明确的可交付物、验收人和退出标准。范围变更需通过变更控制委员会评估，不得以口头方式承诺额外交付。", 18, "阶段模型", 27),
            (6, 19, "项目复盘应在里程碑结束后的 5 个工作日内完成。复盘聚焦目标达成、关键决策、风险和可复用经验，避免将复盘变成个人追责。改进项必须明确负责人、截止日期和验证方式。", 5, "复盘原则", 28),
            (1, 2, "GTE-3000 支持通过 REST API 查询设备状态。接口 GET /v1/devices/{serial}/health 返回 CPU、内存、温度、在线时长和端口状态。鉴权使用租户级 API Key，请求头字段为 X-Api-Key。", 43, "设备状态接口", 29),
        ]
        for kb_id, doc_id, content, page, heading, position in chunk_rows:
            embedding = json.dumps(embed_text(content))
            cur = conn.execute(
                "INSERT INTO chunks(doc_id,kb_id,content,page,heading,position,embedding,created_at) VALUES (?,?,?,?,?,?,?,?)",
                (doc_id, kb_id, content, page, heading, position, embedding, now),
            )
            conn.execute("INSERT INTO document_chunks_fts(chunk_id,content,tokenized) VALUES (?,?,?)", (cur.lastrowid, content, " ".join(tokenize(content, True))))

        apps = [
            ("品牌客服助手", "面向一线客服与客户成功团队，基于售后政策、FAQ 和产品文档给出可溯源答复。", "sparkles", "#3767f5", json.dumps([2, 1]), "qwen-plus", "hybrid-rerank", 18420, 94.2, "online", _iso(days_ago=120)),
            ("研发知识 Copilot", "快速定位接口、版本、部署和故障处理资料，减少研发检索与跨团队确认成本。", "code", "#0ea5a4", json.dumps([1]), "qwen-plus", "hybrid-rerank", 12360, 91.8, "online", _iso(days_ago=110)),
            ("HR 政策顾问", "为员工解释假勤、福利、绩效和报销政策，自动引用最新制度条款。", "briefcase", "#e77c3e", json.dumps([3]), "qwen-plus", "hybrid", 6840, 89.6, "online", _iso(days_ago=90)),
            ("合规问答专家", "面向法务与安全团队，检索数据合规、供应商准入和审计规范。", "shield-check", "#d4a12a", json.dumps([4]), "qwen-plus", "hybrid-rerank", 3920, 96.1, "online", _iso(days_ago=75)),
        ]
        conn.executemany(
            "INSERT INTO apps(name,description,icon,accent,kb_ids,model,strategy,question_count,accuracy,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            apps,
        )

        conn.execute(
            "INSERT INTO chat_sessions(user_id,app_id,title,created_at,updated_at) VALUES (?,?,?,?,?)",
            (1, 1, "GTE-3000 保修期与售后范围", _iso(hours_ago=2), _iso(minutes_ago=42)),
        )
        session_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        citations = [
            {"index": 1, "chunk_id": 5, "document": "GTE 系列售后与保修政策.pdf", "page": 12, "heading": "二、保修期限", "score": 0.96, "snippet": "GTE-3000 智能网关自签收之日起提供 36 个月整机保修。首 12 个月提供免费上门维修，第 13 至 36 个月提供返厂维修服务。"},
            {"index": 2, "chunk_id": 6, "document": "GTE 系列售后与保修政策.pdf", "page": 13, "heading": "三、保修范围与除外责任", "score": 0.92, "snippet": "设备进水、跌落、雷击等非正常使用造成的损坏；未经授权拆机或改装；超出正常工作环境使用，均不在免费保修范围内。"},
            {"index": 3, "chunk_id": 7, "document": "GTE 系列售后与保修政策.pdf", "page": 15, "heading": "四、售后流程", "score": 0.87, "snippet": "标准受理时效为工作日 4 小时内响应，寄修设备签收后 3 个工作日内完成检测。"},
        ]
        conn.execute(
            "INSERT INTO chat_messages(session_id,role,content,citations,latency_ms,created_at) VALUES (?,?,?,?,?,?)",
            (session_id, "user", "GTE-3000 的保修期是多久？哪些情况不在保修范围内？", "[]", 0, _iso(minutes_ago=45)),
        )
        conn.execute(
            "INSERT INTO chat_messages(session_id,role,content,citations,latency_ms,created_at) VALUES (?,?,?,?,?,?)",
            (session_id, "assistant", "GTE-3000 自签收之日起提供 **36 个月整机保修**。其中前 12 个月为免费上门维修，第 13–36 个月转为返厂维修；保修起始日按购机发票或签收记录中较晚的日期计算。[1]\n\n以下情况不属于免费保修范围：设备进水、跌落、雷击等非正常使用造成的损坏；未经授权拆机或改装；超出规定工作环境使用；耗材与随机附件自然损耗；或无法提供有效购买凭证且序列号校验失败。[2]\n\n如需报修，建议同时准备设备序列号与购买凭证。标准受理时效为工作日 4 小时内响应，寄修设备签收后 3 个工作日内完成检测。[3]", json.dumps(citations, ensure_ascii=False), 1280, _iso(minutes_ago=42)),
        )

        suites = [
            ("GTE 产品问答基准集", 1, 120, 92, "ready", _iso(hours_ago=8)),
            ("售后服务长尾问题集", 2, 86, 88, "ready", _iso(days_ago=2)),
            ("员工政策敏感问答集", 3, 64, 81, "ready", _iso(days_ago=4)),
        ]
        conn.executemany("INSERT INTO eval_suites(name,kb_id,case_count,coverage,status,updated_at) VALUES (?,?,?,?,?,?)", suites)
        runs = [
            (1, "Baseline · 向量召回", "vector", "completed", 0.624, 0.711, 0.802, 982, 120, _iso(days_ago=18)),
            (1, "Hybrid · BM25 + 向量", "hybrid", "completed", 0.781, 0.826, 0.879, 1150, 120, _iso(days_ago=13)),
            (1, "Hybrid + 查询改写", "hybrid-rewrite", "completed", 0.812, 0.858, 0.901, 1380, 120, _iso(days_ago=8)),
            (1, "Hybrid + Rerank", "hybrid-rerank", "completed", 0.856, 0.912, 0.945, 1460, 120, _iso(days_ago=3)),
            (1, "Agentic RAG · 自适应", "agentic", "completed", 0.884, 0.928, 0.962, 1820, 120, _iso(hours_ago=8)),
            (2, "售后 FAQ 回归", "hybrid-rerank", "completed", 0.841, 0.896, 0.934, 1320, 86, _iso(days_ago=2)),
            (3, "HR 政策基线", "hybrid", "completed", 0.792, 0.833, 0.918, 1108, 64, _iso(days_ago=4)),
        ]
        conn.executemany(
            "INSERT INTO eval_runs(suite_id,name,strategy,status,context_recall,answer_accuracy,faithfulness,latency_ms,case_count,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
            runs,
        )

        agent_steps = [
            {"name": "理解问题", "type": "intent", "duration": 180, "detail": "识别为售后政策咨询，抽取产品型号 GTE-3000、意图 warranty_scope", "status": "done"},
            {"name": "查询改写", "type": "rewrite", "duration": 240, "detail": "补全为「GTE-3000 保修期限 除外责任 售后流程」", "status": "done"},
            {"name": "混合召回", "type": "retrieve", "duration": 310, "detail": "BM25 + 向量召回 18 个候选片段，RRF 融合后保留 12 个", "status": "done"},
            {"name": "相关性判断", "type": "judge", "duration": 210, "detail": "Top 8 相关性 0.91，无需二次检索", "status": "done"},
            {"name": "重排与压缩", "type": "rerank", "duration": 260, "detail": "gte-rerank 精选 3 个证据片段，压缩至 486 tokens", "status": "done"},
            {"name": "生成与校验", "type": "generate", "duration": 920, "detail": "生成带引用答案，3/3 引用均可定位到原文", "status": "done"},
        ]
        conn.execute(
            "INSERT INTO agent_runs(session_id,title,status,duration_ms,steps,created_at) VALUES (?,?,?,?,?,?)",
            (session_id, "GTE-3000 保修咨询", "success", 2120, json.dumps(agent_steps, ensure_ascii=False), _iso(minutes_ago=42)),
        )
        other_agents = [
            ("API 限流与重试策略", "success", 1840, [{"name": "查询改写", "duration": 210, "status": "done"}, {"name": "混合召回", "duration": 280, "status": "done"}, {"name": "证据重排", "duration": 240, "status": "done"}, {"name": "答案生成", "duration": 1110, "status": "done"}], _iso(hours_ago=1)),
            ("年假顺延规则", "success", 1610, [{"name": "意图识别", "duration": 160, "status": "done"}, {"name": "权限校验", "duration": 90, "status": "done"}, {"name": "检索", "duration": 260, "status": "done"}, {"name": "生成", "duration": 1100, "status": "done"}], _iso(hours_ago=4)),
            ("客户投诉升级路径", "needs_review", 2860, [{"name": "意图识别", "duration": 170, "status": "done"}, {"name": "查询改写", "duration": 230, "status": "done"}, {"name": "二次检索", "duration": 720, "status": "done"}, {"name": "生成", "duration": 1740, "status": "warning"}], _iso(hours_ago=7)),
        ]
        for title, status, duration, steps, created in other_agents:
            conn.execute(
                "INSERT INTO agent_runs(session_id,title,status,duration_ms,steps,created_at) VALUES (?,?,?,?,?,?)",
                (session_id, title, status, duration, json.dumps(steps, ensure_ascii=False), created),
            )

        activities = [
            ("林知远", "发布了知识库版本", "产品与技术文档 · v4.2.0", "publish", _iso(minutes_ago=18)),
            ("系统任务", "完成批量向量化", "边缘设备数据采集白皮书.pdf · 64 页", "index", _iso(minutes_ago=36)),
            ("张三", "提交了 12 个评测用例", "售后服务长尾问题集", "eval", _iso(hours_ago=1)),
            ("林知远", "调整了检索策略", "品牌客服助手 · Hybrid + Rerank", "strategy", _iso(hours_ago=2)),
            ("王五", "邀请新成员加入", "合规与风控中心 · 只读权限", "member", _iso(hours_ago=5)),
            ("系统任务", "完成索引健康检查", "6 个知识库 · 0 个异常片段", "health", _iso(hours_ago=8)),
        ]
        conn.executemany(
            "INSERT INTO activities(actor,action,target,kind,created_at) VALUES (?,?,?,?,?)",
            activities,
        )

        models = [
            ("对话模型", "阿里云百炼", "chat", "qwen-plus", "OpenAI Compatible", None, "healthy", 840, 128420, 1),
            ("向量模型", "阿里云百炼", "embedding", "text-embedding-v4", "OpenAI Compatible", 1024, "healthy", 126, 286340, 1),
            ("重排模型", "阿里云百炼", "rerank", "gte-rerank", "DashScope Native", None, "healthy", 214, 48210, 1),
            ("备用对话模型", "本地部署", "chat", "qwen2.5-72b-instruct", "vLLM", None, "standby", 1020, 6200, 0),
        ]
        conn.executemany(
            "INSERT INTO model_configs(name,provider,model_type,model_id,protocol,dimension,status,latency_ms,monthly_calls,is_default) VALUES (?,?,?,?,?,?,?,?,?,?)",
            models,
        )
from .database import tokenize


