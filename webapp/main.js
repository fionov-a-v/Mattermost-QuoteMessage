(() => {
    'use strict';

    const pluginId = 'com.local.quote-message';
    const messageSelector = '.post-message__text';
    const popupClass = 'quote-message-selection';
    const actionClass = 'quote-message-action';

    // A root post can appear twice, with two different drafts on the same screen.
    function composerFor(source) {
        const thread = source.closest('.ThreadViewer, #rhsContainer');
        const box = thread ? thread.querySelector('textarea#reply_textbox') :
            source.closest('#post-list')?.closest('#app-content')?.querySelector('textarea#post_textbox');
        return box && !box.disabled && !box.readOnly ? box : null;
    }

    function appendQuote(box, text) {
        const quoted = text.replace(/\r\n?/g, '\n').split('\n').map((line) => '> ' + line).join('\n');
        const end = box.value.length;
        const separator = end && !box.value.endsWith('\n') ? '\n' : '';
        box.focus();
        box.setRangeText(separator + quoted + '\n\n', end, end, 'end');
        // Trigger the same React onChange that persists typed input to the draft.
        box.dispatchEvent(new Event('input', {bubbles: true}));
        box.scrollTop = box.scrollHeight;
    }

    function QuoteAction({post}) {
        if (!post.message?.trim()) {
            return null;
        }
        return window.React.createElement('button', {
            type: 'button',
            className: actionClass,
            title: 'Цитировать сообщение',
            'aria-label': 'Цитировать сообщение',
            onClick(event) {
                event.stopPropagation();
                const box = composerFor(event.currentTarget);
                if (box) {
                    appendQuote(box, post.message);
                }
            },
        }, window.React.createElement('i', {className: 'icon icon-format-quote-open', 'aria-hidden': true}));
    }

    function selectedMessage() {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) {
            return null;
        }
        const range = selection.getRangeAt(0);
        const start = range.startContainer;
        const message = (start.nodeType === Node.ELEMENT_NODE ? start : start.parentElement)?.closest(messageSelector);
        if (!message || !message.contains(range.endContainer)) {
            return null;
        }
        const box = composerFor(message);
        const text = selection.toString();
        return box && text.trim() ? {range, text, box} : null;
    }

    function enableSelectionButton() {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = popupClass;
        button.title = 'Цитировать выделенный текст';
        button.setAttribute('aria-label', button.title);
        const icon = document.createElement('i');
        icon.className = 'icon icon-format-quote-open';
        icon.setAttribute('aria-hidden', 'true');
        button.append(icon);
        button.hidden = true;
        document.body.append(button);

        function update() {
            const selected = selectedMessage();
            const rect = selected?.range.getClientRects()[0];
            if (!rect || rect.bottom <= 0 || rect.top >= innerHeight ||
                !selected.range.startContainer.isConnected) {
                button.hidden = true;
                return;
            }
            // Scrolling a pane can clip its selection while the range still has a viewport rect.
            const x = Math.min(innerWidth - 1, Math.max(0, rect.left + Math.min(2, rect.width / 2)));
            const y = Math.min(innerHeight - 1, Math.max(0, (rect.top + rect.bottom) / 2));
            const hit = document.elementFromPoint(x, y);
            if (!hit?.closest(messageSelector)?.contains(selected.range.startContainer) && !button.contains(hit)) {
                button.hidden = true;
                return;
            }
            button.hidden = false;
            button.style.left = Math.max(4, Math.min(rect.left, innerWidth - button.offsetWidth - 4)) + 'px';
            button.style.top = (rect.top >= button.offsetHeight + 4 ?
                rect.top - button.offsetHeight - 4 : rect.bottom + 4) + 'px';
        }

        let frame = 0;
        function scheduleUpdate() {
            if (!frame) {
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    update();
                });
            }
        }
        function dismiss(event) {
            if (event.key === 'Escape') {
                cancelAnimationFrame(frame);
                frame = 0;
                button.hidden = true;
            }
        }
        button.onmousedown = (event) => event.preventDefault();
        button.onclick = () => {
            const selected = selectedMessage();
            button.hidden = true;
            if (selected) {
                window.getSelection().removeAllRanges();
                appendQuote(selected.box, selected.text);
            }
        };
        document.addEventListener('selectionchange', scheduleUpdate);
        document.addEventListener('scroll', scheduleUpdate, true);
        document.addEventListener('keydown', dismiss);
        window.addEventListener('resize', scheduleUpdate);
        return () => {
            document.removeEventListener('selectionchange', scheduleUpdate);
            document.removeEventListener('scroll', scheduleUpdate, true);
            document.removeEventListener('keydown', dismiss);
            window.removeEventListener('resize', scheduleUpdate);
            cancelAnimationFrame(frame);
            button.remove();
        };
    }

    class QuotePlugin {
        initialize(registry) {
            this.actionId = registry.registerPostActionComponent(QuoteAction);
            this.registry = registry;
            this.style = document.createElement('style');
            this.style.textContent = `
                .${actionClass}, .${popupClass} {
                    display: inline-flex; align-items: center; justify-content: center;
                    width: 32px; height: 32px; padding: 0; border: 0; border-radius: 4px;
                    background: transparent; color: rgba(var(--center-channel-color-rgb), .72);
                    cursor: pointer; font-size: 18px;
                }
                .${popupClass} {
                    position: fixed; z-index: 1100; background: var(--center-channel-bg);
                    border: 1px solid rgba(var(--center-channel-color-rgb), .16);
                    box-shadow: 0 2px 6px rgba(0, 0, 0, .16);
                }
                .${popupClass}[hidden] { display: none; }
                .${actionClass}:hover, .${popupClass}:hover { color: var(--link-color); }
            `;
            document.head.append(this.style);
            this.removeSelectionButton = enableSelectionButton();
        }

        uninitialize() {
            this.removeSelectionButton();
            this.style.remove();
            this.registry.unregisterComponent(this.actionId);
        }
    }

    window.registerPlugin(pluginId, new QuotePlugin());
})();
