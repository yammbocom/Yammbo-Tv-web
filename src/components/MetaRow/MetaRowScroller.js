// Yammbo Tv: fila de portadas que se desliza de lado. El core da 10 por
// catálogo y antes cada pantalla escondía con CSS las que no cabían (7 de 10 en
// el móvil). Con el dedo o el trackpad se arrastra; con ratón hay flechas.

const React = require('react');
const PropTypes = require('prop-types');
const { default: Icon } = require('@stremio/stremio-icons/react');
const styles = require('./styles');

const MetaRowScroller = ({ children }) => {
    const scrollerRef = React.useRef(null);
    const [canScroll, setCanScroll] = React.useState({ back: false, forward: false });
    const update = React.useCallback(() => {
        const scroller = scrollerRef.current;
        if (scroller === null) {
            return;
        }

        const max = scroller.scrollWidth - scroller.clientWidth;
        const back = scroller.scrollLeft > 4;
        const forward = scroller.scrollLeft < max - 4;
        setCanScroll((current) => (
            current.back === back && current.forward === forward ? current : { back, forward }
        ));
    }, []);
    const scrollPage = React.useCallback((direction) => {
        const scroller = scrollerRef.current;
        scroller.scrollBy({ left: direction * scroller.clientWidth * 0.8, behavior: 'smooth' });
    }, []);
    const onBack = React.useCallback(() => scrollPage(-1), []);
    const onForward = React.useCallback(() => scrollPage(1), []);
    // Teclado o mando: el foco va a la portada de al lado y la fila lo sigue. La
    // navegación espacial no veía las que estaban fuera de la vista y se atascaba.
    const onKeyDown = React.useCallback((event) => {
        const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (direction === 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }

        const items = Array.from(scrollerRef.current.children);
        const index = items.indexOf(event.target);
        const next = index === -1 ? null : items[index + direction];
        if (next) {
            event.preventDefault();
            next.focus({ preventScroll: true });
            next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }, []);
    React.useLayoutEffect(() => {
        update();
    }, [children]);
    React.useEffect(() => {
        if (typeof window.ResizeObserver !== 'function') {
            window.addEventListener('resize', update);
            return () => window.removeEventListener('resize', update);
        }

        const observer = new window.ResizeObserver(update);
        observer.observe(scrollerRef.current);
        return () => observer.disconnect();
    }, []);
    // Las flechas son solo para el ratón; con teclado o mando, onKeyDown.
    return (
        <div className={styles['scroller-container']}>
            <div ref={scrollerRef} className={styles['meta-items-container']} onScroll={update} onKeyDown={onKeyDown}>
                {children}
            </div>
            {
                canScroll.back ?
                    <button type={'button'} className={styles['arrow-back']} tabIndex={-1} aria-hidden={true} onClick={onBack}>
                        <Icon className={styles['arrow-icon']} name={'chevron-back'} />
                    </button>
                    :
                    null
            }
            {
                canScroll.forward ?
                    <button type={'button'} className={styles['arrow-forward']} tabIndex={-1} aria-hidden={true} onClick={onForward}>
                        <Icon className={styles['arrow-icon']} name={'chevron-forward'} />
                    </button>
                    :
                    null
            }
        </div>
    );
};

MetaRowScroller.propTypes = {
    children: PropTypes.node,
};

module.exports = MetaRowScroller;
