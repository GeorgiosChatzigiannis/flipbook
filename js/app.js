const App = (() => {
    // DOM Elements
    const $container = $('#container');
    const $bookBlock = $('#bb-bookblock');
    const $navNext = $('#bb-nav-next');
    const $navPrev = $('#bb-nav-prev').hide();
    const $menuItemsList = $('#menu-toc');
    const $tblcontents = $('#tblcontents');
    
    // State variables
    let bbPlugin = null;
    let bookData = [];
    let totalPages = 0;
    let loadedPages = 0;
    let current = 0;
    let isLoading = false;

    // Initialization (async για να χρησιμοποιήσουμε το Fetch API)
    const init = async () => {
        try {
            // Φέρνουμε τα δεδομένα από το JSON αρχείο
            const response = await fetch('data.json');
            bookData = await response.json();
            totalPages = bookData.length;
            
            // Φορτώνουμε αρχικά τις 3 πρώτες σελίδες στο DOM
            renderPages(3);
            
            // Αρχικοποίηση του BookBlock Plugin
            bbPlugin = $bookBlock.bookblock({
                speed: 800,
                perspective: 2000,
                shadowSides: 0.8,
                shadowFlip: 0.4,
                onEndFlip: (oldIndex, pageIndex, isLimit) => {
                    current = pageIndex;
                    updateTOC();
                    updateNavigation(isLimit);
                    setJSP('init');
                    setJSP('destroy', oldIndex);

                    // LAZY LOAD LOGIC: Αν πλησιάζουμε στο τέλος όσων έχουμε φορτώσει, φέρε κι άλλα
                    if (current >= loadedPages - 2 && loadedPages < totalPages && !isLoading) {
                        renderPages(2); // Φορτώνει τις επόμενες 2 σελίδες
                    }
                }
            });

            // Αρχικοποίηση events (clicks, resize, κλπ)
            initEvents();
            
            // Αρχικοποίηση του scrollbar για την 1η σελίδα
            setJSP('init');
            updateTOC();

        } catch (error) {
            console.error("Σφάλμα κατά τη φόρτωση του βιβλίου:", error);
        }
    };

    // Συνάρτηση που "χτίζει" τα HTML στοιχεία δυναμικά
    const renderPages = (countToLoad) => {
        if (loadedPages >= totalPages) return;
        isLoading = true;

        let pagesHtml = '';
        let tocHtml = '';
        const limit = Math.min(loadedPages + countToLoad, totalPages);

        for (let i = loadedPages; i < limit; i++) {
            const page = bookData[i];
            
            // Δημιουργία της σελίδας με Template Literals (Σύγχρονη JS)
            pagesHtml += `
                <div class="bb-item" id="${page.id}">
                    <div class="content">
                        <div class="scroller">
                            <h2>${page.title}</h2>
                            ${page.content}
                        </div>
                    </div>
                </div>
            `;
            
            // Δημιουργία του αντίστοιχου link στο Table of Contents
            tocHtml += `<li><a href="#${page.id}">${page.title}</a></li>`;
        }

        // Εισαγωγή στο DOM
        $bookBlock.append(pagesHtml);
        $menuItemsList.append(tocHtml);
        
        loadedPages = limit;

        // Κρίσιμο: Ενημερώνουμε το plugin ότι προστέθηκαν νέα elements!
        if (bbPlugin) {
            bbPlugin.bookblock('update');
        }

        bindTOCEvents();
        updateNavigation(current === loadedPages - 1 && loadedPages === totalPages);
        
        isLoading = false;
    };

    // Events για κουμπιά και touch swipes
    const initEvents = () => {
        $navNext.on('click', () => { bbPlugin.bookblock('next'); return false; });
        $navPrev.on('click', () => { bbPlugin.bookblock('prev'); return false; });
        $tblcontents.on('click', toggleTOC);

        // Responsive re-init του scrollbar
        $(window).on('debouncedresize', () => {
            setJSP('reinit');
        });

        // Swipe events (χρησιμοποιώντας event delegation επειδή τα items μπαίνουν δυναμικά)
        $bookBlock.on('swipeleft', '.bb-item', () => {
            if ($container.data('opened')) return false;
            bbPlugin.bookblock('next');
            return false;
        });
        
        $bookBlock.on('swiperight', '.bb-item', () => {
            if ($container.data('opened')) return false;
            bbPlugin.bookblock('prev');
            return false;
        });
    };

    // Σύνδεση των κλικς στο μενού
    const bindTOCEvents = () => {
        $menuItemsList.children('li').off('click').on('click', function() {
            const idx = $(this).index();
            const jump = () => bbPlugin.bookblock('jump', idx + 1);
            current !== idx ? closeTOC(jump) : closeTOC();
            return false;
        });
    };

    // Διαχείριση των custom scrollbars
    const setJSP = (action, idx = current) => {
        const $content = $bookBlock.children('.bb-item').eq(idx).find('div.content');
        const apiJSP = $content.data('jsp');
        
        if (action === 'init' && apiJSP === undefined) {
            $content.jScrollPane({ verticalGutter: 0, hideFocus: true });
        } else if (action === 'reinit' && apiJSP !== undefined) {
            apiJSP.reinitialise();
        } else if (action === 'destroy' && apiJSP !== undefined) {
            apiJSP.destroy();
        }
    };

    // UI Updates
    const updateTOC = () => {
        $menuItemsList.children('li').removeClass('menu-toc-current').eq(current).addClass('menu-toc-current');
    };

    const updateNavigation = (isLastPage) => {
        const isAbsolutelyLast = (isLastPage && loadedPages === totalPages);
        
        if (current === 0) {
            $navNext.show();
            $navPrev.hide();
        } else if (isAbsolutelyLast) {
            $navNext.hide();
            $navPrev.show();
        } else {
            $navNext.show();
            $navPrev.show();
        }
    };

    // Menu Sidebar animations
    const toggleTOC = () => {
        const opened = $container.data('opened');
        opened ? closeTOC() : openTOC();
    };

    const openTOC = () => {
        $navNext.hide();
        $navPrev.hide();
        $container.addClass('slideRight').data('opened', true);
    };

    const closeTOC = (callback) => {
        updateNavigation(current === loadedPages - 1 && loadedPages === totalPages);
        $container.removeClass('slideRight').data('opened', false);
        if (callback) {
            setTimeout(callback, 300); // 300ms για να ολοκληρωθεί το CSS transition
        }
    };

    return { init };
})();

// Ξεκινάμε την εφαρμογή μόλις φορτώσει το έγγραφο
$(document).ready(() => {
    App.init();
});