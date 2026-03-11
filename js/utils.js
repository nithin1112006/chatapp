/**
 * Utility functions for the chat application
 */

const Utils = {
    /**
     * Generate a unique ID
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    /**
     * Format timestamp to readable time
     */
    formatTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
        
        const timeString = date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
        
        if (diffDays === 0) {
            return timeString;
        } else if (diffDays === 1) {
            return `Yesterday ${timeString}`;
        } else if (diffDays < 7) {
            const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
            return `${dayName} ${timeString}`;
        } else {
            const dateString = date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
            });
            return `${dateString} ${timeString}`;
        }
    },

    /**
     * Escape HTML to prevent XSS attacks
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    },

    /**
     * Parse text formatting (bold, italic, underline, code, links)
     */
    parseFormatting(text) {
        // Escape HTML first
        let formatted = this.escapeHtml(text);
        
        // Bold: **text** or __text__
        formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        formatted = formatted.replace(/__(.*?)__/g, '<strong>$1</strong>');
        
        // Italic: *text* or _text_
        formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
        formatted = formatted.replace(/_(.*?)_/g, '<em>$1</em>');
        
        // Underline: ~~text~~
        formatted = formatted.replace(/~~(.*?)~~/g, '<u>$1</u>');
        
        // Code: `text`
        formatted = formatted.replace(/`(.*?)`/g, '<code>$1</code>');
        
        // Links: URLs
        const urlRegex = /(https?:\/\/[^\s<]+)/g;
        formatted = formatted.replace(urlRegex, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
        
        return formatted;
    },

    /**
     * Get initials from username
     */
    getInitials(username) {
        return username
            .split(' ')
            .map(word => word[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    },

    /**
     * Validate username
     */
    validateUsername(username) {
        const trimmed = username.trim();
        
        if (trimmed.length < 3) {
            return { valid: false, error: 'Username must be at least 3 characters' };
        }
        
        if (trimmed.length > 20) {
            return { valid: false, error: 'Username must be less than 20 characters' };
        }
        
        if (!/^[a-zA-Z0-9_\s]+$/.test(trimmed)) {
            return { valid: false, error: 'Username can only contain letters, numbers, underscores, and spaces' };
        }
        
        return { valid: true, error: null };
    },

    /**
     * Validate room name
     */
    validateRoomName(name) {
        const trimmed = name.trim();
        
        if (trimmed.length < 3) {
            return { valid: false, error: 'Room name must be at least 3 characters' };
        }
        
        if (trimmed.length > 30) {
            return { valid: false, error: 'Room name must be less than 30 characters' };
        }
        
        return { valid: true, error: null };
    },

    /**
     * Show notification
     */
    showNotification(message, type = 'info') {
        const container = document.getElementById('notification-container');
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        
        notification.innerHTML = `
            <i class="fas ${icons[type] || icons.info}"></i>
            <span>${message}</span>
        `;
        
        container.appendChild(notification);
        
        // Auto remove after 4 seconds
        setTimeout(() => {
            notification.style.animation = 'notificationOut 0.3s ease forwards';
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    },

    /**
     * Debounce function
     */
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    /**
     * Store data in localStorage
     */
    storage: {
        set(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
            } catch (e) {
                console.error('Storage error:', e);
            }
        },
        
        get(key, defaultValue = null) {
            try {
                const item = localStorage.getItem(key);
                return item ? JSON.parse(item) : defaultValue;
            } catch (e) {
                console.error('Storage error:', e);
                return defaultValue;
            }
        },
        
        remove(key) {
            try {
                localStorage.removeItem(key);
            } catch (e) {
                console.error('Storage error:', e);
            }
        }
    },

    /**
     * Common emojis for the picker
     */
    emojis: [
        '😀', '😃', '😄', '😁', '😅', '😂', '🤣', '😊',
        '😇', '🙂', '😉', '😍', '🥰', '😘', '😋', '😜',
        '🤔', '🤨', '😐', '😑', '😶', '🙄', '😏', '😣',
        '😮', '🤐', '😯', '😪', '😫', '🥱', '😴', '🤤',
        '😷', '🤒', '🤕', '🤢', '🤮', '🥵', '🥶', '😵',
        '👋', '🤚', '✋', '🖖', '👌', '🤌', '🤏', '✌️',
        '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇',
        '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌',
        '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍',
        '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘',
        '🔥', '⭐', '✨', '💫', '🎉', '🎊', '🎈', '🎁'
    ]
};

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Utils;
}