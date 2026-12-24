import React, { forwardRef } from 'react';
import { useServices } from 'stremio/services';
import { MultiselectMenu, Toggle } from 'stremio/components';
import { Card, Section, Option } from '../components';
import useInterfaceOptions from './useInterfaceOptions';

type Props = {
    profile: Profile,
};

const Interface = forwardRef<HTMLDivElement, Props>(({ profile }: Props, ref) => {
    const { shell } = useServices();

    const {
        interfaceLanguageSelect,
        quitOnCloseToggle,
        escExitFullscreenToggle,
        hideSpoilersToggle,
    } = useInterfaceOptions(profile);

    return (
        <Section ref={ref} label={'INTERFACE'}>
            <Card>
                <Option label={'SETTINGS_UI_LANGUAGE'}>
                    <MultiselectMenu
                        className={'multiselect'}
                        {...interfaceLanguageSelect}
                    />
                </Option>
                {
                    shell.active &&
                        <Option label={'SETTINGS_QUIT_ON_CLOSE'}>
                            <Toggle
                                {...quitOnCloseToggle}
                            />
                        </Option>
                }
                {
                    shell.active &&
                        <Option label={'SETTINGS_FULLSCREEN_EXIT'}>
                            <Toggle
                                {...escExitFullscreenToggle}
                            />
                        </Option>
                }
                <Option label={'SETTINGS_BLUR_UNWATCHED_IMAGE'}>
                    <Toggle
                        {...hideSpoilersToggle}
                    />
                </Option>
            </Card>
        </Section>
    );
});

export default Interface;
