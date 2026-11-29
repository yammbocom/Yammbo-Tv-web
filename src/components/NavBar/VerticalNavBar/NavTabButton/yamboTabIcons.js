// Yammbo Tv: iconos de la barra de pestañas (los de @stremio/stremio-icons no
// traen micrófono ni antena). Trazo fino a 24x24, hereda `currentColor`; el
// grosor del trazo activo lo pone styles.less.

const React = require('react');
const useYamboUser = require('stremio/common/useYamboUser');

const SvgBase = (props) => (
    <svg
        className={props.className}
        viewBox={'0 0 24 24'}
        width={'24'}
        height={'24'}
        fill={'none'}
        stroke={'currentColor'}
        strokeWidth={'1.8'}
        strokeLinecap={'round'}
        strokeLinejoin={'round'}
        aria-hidden={'true'}
    >
        {props.children}
    </svg>
);

// Casa con puerta.
const HomeIcon = (props) => (
    <SvgBase className={props.className}>
        <path d={'M3 10.5 12 3l9 7.5'} />
        <path d={'M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5'} />
        <path d={'M10 21v-6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6'} />
    </SvgBase>
);

// Tele con dos antenas.
const TvIcon = (props) => (
    <SvgBase className={props.className}>
        <rect x={'3'} y={'8'} width={'18'} height={'12'} rx={'2.5'} />
        <path d={'m8 3 4 5 4-5'} />
    </SvgBase>
);

// Micrófono: cápsula, arco y pie.
const MicIcon = (props) => (
    <SvgBase className={props.className}>
        <rect x={'9'} y={'3'} width={'6'} height={'11'} rx={'3'} />
        <path d={'M5 11a7 7 0 0 0 14 0'} />
        <path d={'M12 18v3'} />
        <path d={'M9 21h6'} />
    </SvgBase>
);

// Lupa.
const SearchIcon = (props) => (
    <SvgBase className={props.className}>
        <circle cx={'11'} cy={'11'} r={'7'} />
        <path d={'m20.5 20.5-4.6-4.6'} />
    </SvgBase>
);

// Mi cuenta: foto del usuario, su inicial sobre círculo oscuro, o una persona
// si no hay sesión.
const AccountIcon = (props) => {
    const className = props.className;
    const user = useYamboUser();
    const avatar = user && typeof user.avatar === 'string' && /^(https?:)?\/\//.test(user.avatar) ? user.avatar : null;
    const label = user ? String(user.name || user.email || '').trim() : '';
    const initial = label.length > 0 ? Array.from(label)[0].toUpperCase() : null;
    if (avatar) {
        return <img className={className} src={avatar} alt={''} draggable={false} />;
    }
    if (initial) {
        return (
            <svg className={className} viewBox={'0 0 24 24'} width={'24'} height={'24'} aria-hidden={'true'}>
                <circle cx={'12'} cy={'12'} r={'11'} fill={'#2a2a2e'} />
                <text x={'12'} y={'12'} textAnchor={'middle'} dominantBaseline={'central'} fontSize={'12'} fontWeight={'700'} fontFamily={'inherit'} fill={'currentColor'}>{initial}</text>
            </svg>
        );
    }
    return (
        <SvgBase className={className}>
            <circle cx={'12'} cy={'8'} r={'4'} />
            <path d={'M4 21a8 8 0 0 1 16 0'} />
        </SvgBase>
    );
};

module.exports = { HomeIcon, TvIcon, MicIcon, SearchIcon, AccountIcon };
