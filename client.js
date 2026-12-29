// Browser half of reset-radar: a compact chip in the session header that
// opens a dialog with recent AI quota-reset entries. Data comes from the
// package's Host route so the browser never talks to airadar.day directly.

window.__ModuleLoader__.load({
  id: '@local/reset-radar',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef, useCallback } = React

    const ENDPOINT = '/plugin-reset-radar/feed'
    const POLL_MS = 15 * 60 * 1000
    const SITE = 'https://airadar.day/zh/resets/'
    const NS = 'resetRadar'
    const MAX_ITEMS = 12
    const PROVIDER_STORAGE_KEY = 'dsh.resetRadar.provider'

    const TEXT = {
      zh: {
        'chip.label': 'AI 额度',
        'chip.loading': 'AI 额度 · 读取中',
        'chip.unavailable': 'AI 额度 · 暂不可用',
        'chip.noItems': '{provider} · 暂无消息',
        'chip.aria': 'AI 额度：{text}',
        'state.announced': '待重置',
        'state.confirmed': '已确认',
        'state.likely': '大概率已完成',
        'state.unknown': '有更新',
        'dialog.title': 'AI 编程额度重置',
        'dialog.subtitle': '来自 AI Radar · 每 15 分钟自动刷新',
        'filter.label': '按商家筛选',
        'filter.all': '全部',
        'action.refresh': '刷新',
        'action.refreshing': '刷新中…',
        'action.close': '关闭',
        'action.site': '打开 AI Radar 重置监控 ↗',
        'item.source': '查看原帖 ↗',
        'item.radar': 'AI Radar 条目 ↗',
        'item.viewOnRadar': '在 AI Radar 查看 ↗',
        'meta.updated': '更新于 {time}',
        'meta.noData': '尚未成功获取',
        'list.none': '暂时没有重置记录。',
        'list.noneProvider': '暂时没有 {provider} 的重置记录。',
        'error.fetch': '获取失败：{message}',
        'error.route': 'Host 路由不可用（HTTP {status}）',
      },
      en: {
        'chip.label': 'AI quota',
        'chip.loading': 'AI quota · Loading',
        'chip.unavailable': 'AI quota · Unavailable',
        'chip.noItems': '{provider} · No updates',
        'chip.aria': 'AI quota: {text}',
        'state.announced': 'Reset announced',
        'state.confirmed': 'Confirmed',
        'state.likely': 'Likely completed',
        'state.unknown': 'Update',
        'dialog.title': 'AI coding quota resets',
        'dialog.subtitle': 'From AI Radar · refreshes every 15 minutes',
        'filter.label': 'Filter by provider',
        'filter.all': 'All',
        'action.refresh': 'Refresh',
        'action.refreshing': 'Refreshing…',
        'action.close': 'Close',
        'action.site': 'Open AI Radar reset monitor ↗',
        'item.source': 'View original post ↗',
        'item.radar': 'AI Radar entry ↗',
        'item.viewOnRadar': 'View on AI Radar ↗',
        'meta.updated': 'Updated {time}',
        'meta.noData': 'No data yet',
        'list.none': 'No reset entries yet.',
        'list.noneProvider': 'No reset entries for {provider} yet.',
        'error.fetch': 'Fetch failed: {message}',
        'error.route': 'Host route unavailable (HTTP {status})',
      },
    }

    const STYLE = [
      '.rr-chip{display:inline-flex;align-items:center;gap:6px;max-width:260px;height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:9999px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap}',
      '.rr-chip:hover,.rr-chip[aria-expanded="true"]{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2)}',
      '.rr-chip:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.rr-chip-text{overflow:hidden;text-overflow:ellipsis}',
      '.rr-dot{flex:none;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}',
      '.rr-dot-warn{background:var(--dsw-alias-state-warn-primary)}',
      '.rr-dot-success{background:var(--dsw-alias-state-success-primary)}',
      '.rr-dot-error{background:var(--dsw-alias-state-error-primary)}',
      '.rr-dialog{margin:auto;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:14px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);width:min(620px,calc(100vw - 32px));max-height:min(82vh,720px);overflow:hidden;box-shadow:0 18px 48px color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}',
      '.rr-dialog::backdrop{background:color-mix(in srgb,var(--dsw-alias-bg-base) 55%,transparent)}',
      '.rr-dialog-inner{display:flex;flex-direction:column;max-height:min(82vh,720px)}',
      '.rr-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 18px 12px;border-bottom:1px solid var(--dsw-alias-border-l1)}',
      '.rr-title{margin:0;font-size:15px;font-weight:600;line-height:1.35}',
      '.rr-sub{margin-top:3px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.rr-head-actions{display:flex;gap:6px;flex:none}',
      '.rr-btn{height:28px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}',
      '.rr-btn:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary)}',
      '.rr-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.rr-btn:disabled{opacity:.55;cursor:default}',
      '.rr-filters{display:flex;flex-wrap:wrap;gap:6px;padding:10px 18px 0}',
      '.rr-filter{height:26px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:9999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;line-height:1;cursor:pointer;white-space:nowrap}',
      '.rr-filter:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}',
      '.rr-filter:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}',
      '.rr-filter[aria-pressed="true"]{border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
      '.rr-body{flex:1;min-height:0;overflow:auto;padding:12px 18px 14px;display:flex;flex-direction:column;gap:10px}',
      '.rr-error{padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1.5;word-break:break-word}',
      '.rr-empty{padding:24px 0;text-align:center;font-size:13px;color:var(--dsw-alias-label-secondary)}',
      '.rr-item{border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:6px}',
      '.rr-item-head{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font-size:11px}',
      '.rr-provider{font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.rr-pill{padding:1px 6px;border-radius:9999px;font-size:11px;line-height:1.6;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}',
      '.rr-pill-warn{color:var(--dsw-alias-state-warn-primary);border-color:var(--dsw-alias-state-warn-primary)}',
      '.rr-pill-success{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary)}',
      '.rr-time{margin-left:auto;color:var(--dsw-alias-label-secondary)}',
      '.rr-item-title{font-size:13px;font-weight:500;line-height:1.45}',
      '.rr-item-desc{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;word-break:break-word}',
      '.rr-links{display:flex;flex-wrap:wrap;gap:12px}',
      '.rr-link{font-size:12px;color:var(--dsw-alias-brand-primary);text-decoration:none}',
      '.rr-link:hover,.rr-site:hover{text-decoration:underline}',
      '.rr-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;border-top:1px solid var(--dsw-alias-border-l1);font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.rr-site{color:var(--dsw-alias-brand-primary);text-decoration:none;font-size:12px;white-space:nowrap}',
    ].join('\n')

    function toneOf(item) {
      if (!item) return 'idle'
      if (item.state === 'announced') return 'warn'
      if (item.state === 'confirmed' || item.state === 'likely') return 'success'
      return 'idle'
    }

    function pad(value) {
      return String(value).padStart(2, '0')
    }

    function shortDate(item) {
      if (item && item.date) return item.date.slice(5)
      if (item && item.timestamp) {
        const date = new Date(item.timestamp)
        return `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
      }
      return ''
    }

    function formatTime(iso) {
      if (!iso) return ''
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return ''
      return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    function formatItemTime(item) {
      if (item && item.timestamp) {
        const date = new Date(item.timestamp)
        return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
      }
      return shortDate(item)
    }

    function toneDotClass(tone) {
      if (tone === 'warn') return 'rr-dot rr-dot-warn'
      if (tone === 'success') return 'rr-dot rr-dot-success'
      if (tone === 'error') return 'rr-dot rr-dot-error'
      return 'rr-dot'
    }

    function readStoredProvider() {
      try {
        const value = window.localStorage.getItem(PROVIDER_STORAGE_KEY)
        return typeof value === 'string' && value !== '' ? value : 'all'
      } catch {
        return 'all'
      }
    }

    function storeProvider(value) {
      try {
        window.localStorage.setItem(PROVIDER_STORAGE_KEY, value)
      } catch {
        /* storage unavailable: the filter still works for this page */
      }
    }

    function ResetRadarChip(props) {
      const t = props.t
      const subscribeLocale = props.subscribeLocale
      const [data, setData] = useState({ items: [], fetchedAt: null, error: null })
      const [loading, setLoading] = useState(true)
      const [open, setOpen] = useState(false)
      const [provider, setProvider] = useState(readStoredProvider)
      const [, setLocaleTick] = useState(0)
      const aliveRef = useRef(true)
      const dialogRef = useRef(null)
      const chooseProvider = useCallback((value) => {
        setProvider(value)
        storeProvider(value)
      }, [])

      useEffect(() => {
        if (typeof subscribeLocale !== 'function') return undefined
        return subscribeLocale(() => setLocaleTick((value) => value + 1))
      }, [subscribeLocale])

      const load = useCallback(async (force) => {
        if (force) setLoading(true)
        try {
          const response = await fetch(ENDPOINT + (force ? '?refresh=1' : ''), {
            headers: { accept: 'application/json' },
            cache: 'no-store',
            credentials: 'same-origin',
          })
          if (!response.ok) {
            throw new Error(t('error.route', { status: response.status }))
          }
          const json = await response.json()
          if (!aliveRef.current) return
          setData({
            items: Array.isArray(json.items) ? json.items : [],
            fetchedAt: typeof json.fetchedAt === 'string' ? json.fetchedAt : null,
            error: typeof json.error === 'string' && json.error !== '' ? json.error : null,
          })
        } catch (error) {
          if (!aliveRef.current) return
          const message = error instanceof Error && error.message ? error.message : String(error)
          setData((previous) => ({ ...previous, error: message }))
        } finally {
          if (aliveRef.current) setLoading(false)
        }
      }, [t])

      useEffect(() => {
        aliveRef.current = true
        void load(false)
        const timer = setInterval(() => { void load(false) }, POLL_MS)
        return () => {
          aliveRef.current = false
          clearInterval(timer)
        }
      }, [load])

      useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return
        if (open && !dialog.open) dialog.showModal()
        else if (!open && dialog.open) dialog.close()
      }, [open])

      const items = data.items
      const providers = []
      for (const item of items) {
        if (item.provider && !providers.includes(item.provider)) providers.push(item.provider)
      }
      if (provider !== 'all' && !providers.includes(provider)) providers.push(provider)
      const visibleItems = provider === 'all'
        ? items
        : items.filter((item) => item.provider === provider)
      const now = new Date()
      const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
      const announced = visibleItems.find((item) => item.state === 'announced' && (!item.date || item.date >= today))
      const head = announced || visibleItems[0]
      let chipText
      let tone
      if (head) {
        tone = data.error ? 'error' : toneOf(head)
        const date = shortDate(head)
        const provider = head.provider || t('chip.label')
        chipText = [provider, t('state.' + head.state), date].filter(Boolean).join(' ')
      } else if (data.error) {
        tone = 'error'
        chipText = t('chip.unavailable')
      } else if (loading) {
        tone = 'idle'
        chipText = t('chip.loading')
      } else if (provider !== 'all') {
        tone = 'idle'
        chipText = t('chip.noItems', { provider })
      } else {
        tone = 'idle'
        chipText = t('chip.label')
      }

      const chipTitle = data.error
        ? t('error.fetch', { message: data.error })
        : chipText

      const rows = visibleItems.slice(0, MAX_ITEMS).map((item) => {
        const itemTone = toneOf(item)
        const pillClass = itemTone === 'warn'
          ? 'rr-pill rr-pill-warn'
          : itemTone === 'success' ? 'rr-pill rr-pill-success' : 'rr-pill'
        const links = []
        if (item.sourceUrl) {
          links.push(h('a', {
            key: 'source',
            className: 'rr-link',
            href: item.sourceUrl,
            target: '_blank',
            rel: 'noopener noreferrer',
          }, t('item.source')))
          if (item.link) {
            links.push(h('a', {
              key: 'radar',
              className: 'rr-link',
              href: item.link,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, t('item.radar')))
          }
        } else if (item.link) {
          links.push(h('a', {
            key: 'radar',
            className: 'rr-link',
            href: item.link,
            target: '_blank',
            rel: 'noopener noreferrer',
          }, t('item.viewOnRadar')))
        }
        return h('article', { key: item.id, className: 'rr-item' },
          h('div', { className: 'rr-item-head' },
            h('span', { className: 'rr-provider' }, item.provider || t('chip.label')),
            h('span', { className: pillClass }, t('state.' + item.state)),
            h('span', { className: 'rr-time' }, formatItemTime(item)),
          ),
          h('div', { className: 'rr-item-title' }, item.label || item.title),
          item.description
            ? h('p', { className: 'rr-item-desc' }, item.description)
            : null,
          links.length > 0
            ? h('div', { className: 'rr-links' }, links)
            : null,
        )
      })

      const dialog = h('dialog', {
        ref: dialogRef,
        className: 'rr-dialog',
        'aria-labelledby': 'rr-dialog-title',
        onCancel(event) {
          event.preventDefault()
          setOpen(false)
        },
        onClose() {
          setOpen(false)
        },
        onClick(event) {
          if (event.target === dialogRef.current) setOpen(false)
        },
      }, open
        ? h('div', { className: 'rr-dialog-inner' },
          h('div', { className: 'rr-head' },
            h('div', null,
              h('h2', { id: 'rr-dialog-title', className: 'rr-title' }, t('dialog.title')),
              h('div', { className: 'rr-sub' }, t('dialog.subtitle')),
            ),
            h('div', { className: 'rr-head-actions' },
              h('button', {
                type: 'button',
                className: 'rr-btn',
                disabled: loading,
                onClick() { void load(true) },
              }, loading ? t('action.refreshing') : t('action.refresh')),
              h('button', {
                type: 'button',
                className: 'rr-btn',
                'aria-label': t('action.close'),
                onClick() { setOpen(false) },
              }, '×'),
            ),
          ),
          h('div', { className: 'rr-filters', role: 'group', 'aria-label': t('filter.label') },
            h('button', {
              key: 'all',
              type: 'button',
              className: 'rr-filter',
              'aria-pressed': provider === 'all' ? 'true' : 'false',
              onClick() { chooseProvider('all') },
            }, t('filter.all')),
            providers.map((name) => h('button', {
              key: name,
              type: 'button',
              className: 'rr-filter',
              'aria-pressed': provider === name ? 'true' : 'false',
              onClick() { chooseProvider(name) },
            }, name)),
          ),
          h('div', { className: 'rr-body' },
            data.error
              ? h('div', { className: 'rr-error', role: 'status' }, t('error.fetch', { message: data.error }))
              : null,
            rows.length > 0
              ? rows
              : h('div', { className: 'rr-empty' },
                provider !== 'all'
                  ? t('list.noneProvider', { provider })
                  : t('list.none')),
          ),
          h('div', { className: 'rr-foot' },
            h('span', { className: 'rr-foot-meta', 'aria-live': 'polite' },
              data.fetchedAt
                ? t('meta.updated', { time: formatTime(data.fetchedAt) })
                : t('meta.noData')),
            h('a', {
              className: 'rr-site',
              href: SITE,
              target: '_blank',
              rel: 'noopener noreferrer',
            }, t('action.site')),
          ),
        )
        : null)

      return h(React.Fragment, null,
        h('style', { key: 'style' }, STYLE),
        h('button', {
          key: 'chip',
          type: 'button',
          className: 'rr-chip',
          'data-reset-radar': '',
          'aria-haspopup': 'dialog',
          'aria-expanded': open ? 'true' : 'false',
          'aria-label': t('chip.aria', { text: chipText }),
          title: chipTitle,
          onClick() { setOpen(true) },
        },
          h('span', { className: toneDotClass(tone), 'aria-hidden': 'true' }),
          h('span', { className: 'rr-chip-text' }, chipText),
        ),
        dialog,
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, TEXT), 'reset-radar: locale')
        const subscribeLocale = typeof ctx.locale.subscribe === 'function'
          ? (fn) => ctx.locale.subscribe(fn)
          : undefined

        function Slot() {
          return h(ResetRadarChip, { t, subscribeLocale })
        }

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities',
          id: 'reset-radar',
          order: -4,
          label: () => t('chip.label'),
        }, Slot))
      },
    }
  },
})
