# Cross-Layer Thinking Guide

> **Purpose**: Think through data flow across layers before implementing.

---

## The Problem

**Most bugs happen at layer boundaries**, not within layers.

Common cross-layer bugs:
- API returns format A, frontend expects format B
- Database stores X, service transforms to Y, but loses data
- Multiple layers implement the same logic differently

---

## Before Implementing Cross-Layer Features

### Step 1: Map the Data Flow

Draw out how data moves:

```
Source → Transform → Store → Retrieve → Transform → Display
```

For each arrow, ask:
- What format is the data in?
- What could go wrong?
- Who is responsible for validation?

### Step 2: Identify Boundaries

| Boundary | Common Issues |
|----------|---------------|
| API ↔ Service | Type mismatches, missing fields |
| Service ↔ Database | Format conversions, null handling |
| Backend ↔ Frontend | Serialization, date formats |
| Component ↔ Component | Props shape changes |

### Step 3: Define Contracts

For each boundary:
- What is the exact input format?
- What is the exact output format?
- What errors can occur?

---

## Common Cross-Layer Mistakes

### Mistake 1: Implicit Format Assumptions

**Bad**: Assuming date format without checking

**Good**: Explicit format conversion at boundaries

### Mistake 2: Scattered Validation

**Bad**: Validating the same thing in multiple layers

**Good**: Validate once at the entry point

### Mistake 3: Leaky Abstractions

**Bad**: Component knows about database schema

**Good**: Each layer only knows its neighbors

### Mistake 4: Framework Lifecycle Mismatch (重要)

**场景**: 当框架管理的资源（如依赖注入的 DB 连接）被传递给延迟执行的代码（如 async generator、回调、定时任务）时，资源可能在延迟代码执行前就已被框架清理。

**真实案例**: FastAPI `StreamingResponse` + 依赖注入
- 路由函数返回 `StreamingResponse(generate())` 后，FastAPI 认为请求处理完成，清理依赖注入的 DB 连接
- `generate()` async generator 是**延迟执行**的，此时使用已关闭的 DB 连接 → 静默失败
- 解决方案：延迟代码中需要的资源必须**自行管理生命周期**，不依赖框架的注入

**触发信号**: 当你看到以下模式时，应该警觉：
- 将依赖注入的资源传入闭包/generator/callback
- 在 `StreamingResponse`/`BackgroundTask` 的 body 中使用路由级依赖
- 任何"先返回、后执行"的延迟模式

---

## Checklist for Cross-Layer Features

Before implementation:
- [ ] Mapped the complete data flow
- [ ] Identified all layer boundaries
- [ ] Defined format at each boundary
- [ ] Decided where validation happens
- [ ] Checked resource lifecycle: any injected resource used in delayed code (generators, callbacks)?

After implementation:
- [ ] Tested with edge cases (null, empty, invalid)
- [ ] Verified error handling at each boundary
- [ ] Checked data survives round-trip

---

## When to Create Flow Documentation

Create detailed flow docs when:
- Feature spans 3+ layers
- Multiple teams are involved
- Data format is complex
- Feature has caused bugs before
