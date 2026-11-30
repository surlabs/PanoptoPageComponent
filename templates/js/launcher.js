
const panoptoLauncher = {
    videos: [],
    launched: false,
    lti_submitted: false,
    // Safari and every browser on iOS block third-party cookies, so the hidden LTI launch cannot sign the user in
    blocksThirdPartyCookies: function() {
        let ua = navigator.userAgent,
            is_ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
            is_safari = /^((?!chrome|chromium|crios|fxios|edg|android).)*safari/i.test(ua);

        return is_ios || is_safari;
    },
    // The new tab stays on about:blank until Panopto answers the LTI launch, however long the sign-in takes.
    // Reading its location throws once Panopto's page is loaded, which is when the session cookie is set.
    waitForLaunch: function(tab, onLaunched) {
        let started = Date.now();
        let timer = setInterval(() => {
            let loaded = false;

            if (tab.closed) {
                clearInterval(timer);
                return;
            }

            try {
                loaded = tab.location.href !== 'about:blank';
            } catch (e) {
                loaded = true;
            }

            if (loaded) {
                clearInterval(timer);
                onLaunched();
            } else if (Date.now() - started > 120000) {
                clearInterval(timer);
            }
        }, 250);
    },
    // While the tab is still blank it belongs to ILIAS, so it can tell the user to wait until Panopto answers
    writeLaunchNotice: function(tab) {
        if (!this.launchNotice) {
            return;
        }

        try {
            let doc = tab.document;
            let box = doc.createElement('div');
            let title = doc.createElement('p');
            let text = doc.createElement('p');
            let viewport = doc.createElement('meta');

            viewport.name = 'viewport';
            viewport.content = 'width=device-width, initial-scale=1';
            doc.head.appendChild(viewport);
            doc.title = 'Panopto';

            box.style.cssText = 'font-family: -apple-system, system-ui, sans-serif; max-width: 420px; margin: 30vh auto 0; padding: 0 24px; text-align: center; color: #1f1f1f;';
            title.style.cssText = 'font-size: 20px; font-weight: 600; margin: 0 0 12px;';
            text.style.cssText = 'font-size: 16px; line-height: 1.4; margin: 0; color: #4f4f4f;';
            title.textContent = this.launchNotice.title;
            text.textContent = this.launchNotice.text;
            box.appendChild(title);
            box.appendChild(text);
            doc.body.appendChild(box);
        } catch (e) {
        }
    },
    launchInNewTab: function(url) {
        let tabName = 'xpan_panopto_' + Date.now();
        let tab = window.open('', tabName);

        if (this.lti_submitted) {
            if (tab) {
                tab.location.href = url;
            }
            return;
        }

        if (tab) {
            this.writeLaunchNotice(tab);
        }

        this.lti_submitted = true;
        let form = document.getElementById('lti_form');
        form.target = tab ? tabName : '_blank';
        form.submit();

        if (tab) {
            this.waitForLaunch(tab, () => {
                setTimeout(() => {
                    tab.location.href = url;
                }, 3000);
            });
        }
    },
    addForm: function(data, url, host) {
        if (!this.launched) {
            $("#ilContentContainer").append(`<iframe name="basicltiLaunchFrame" id="basicltiLaunchFrame" src="${host}/Panopto/BasicLTI/BasicLTILanding.aspx" style="display:none;"></iframe>`);

            this.launched = true;
            let form = document.createElement('form');
            form.id = 'lti_form';
            form.method = 'post';
            form.action = url;
            form.target = 'basicltiLaunchFrame';
            form.enctype = 'application/x-www-form-urlencoded';

            for (const key in data) {
                if (data.hasOwnProperty(key)) {
                    const value = data[key];
                    let input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = key;
                    input.value = value;
                    form.appendChild(input);
                }
            }

            document.getElementById('ilContentContainer').appendChild(form);

            if (!this.blocksThirdPartyCookies()) {
                this.lti_submitted = true;
                form.submit();
            }
        }
    },
    addVideo : function (id, host, isPlaylist, randomId, openLabel, launchNotice) {
        this.launchNotice = launchNotice || null;
        setTimeout(()=>{
            $("#ppco_iframe_container_"+randomId).append(`
        <iframe src='https://${host}/Panopto/Pages/Embed.aspx?${isPlaylist ? 'p' : ''}id=${id}&v=1' frameborder='0' allowfullscreen style='width:100%;aspect-ratio: 16/9'></iframe>`)   ;
            if (this.blocksThirdPartyCookies()) {
                let viewerUrl = `https://${host}/Panopto/Pages/Viewer.aspx?${isPlaylist ? 'p' : ''}id=${id}`;
                $('<button type="button" class="btn btn-default"></button>')
                    .text(openLabel)
                    .on('click', () => this.launchInNewTab(viewerUrl))
                    .appendTo("#ppco_iframe_container_"+randomId);
            }
            if(!this.videos.some(video => video[1] === randomId)){
                this.videos.push([$("#ppco_iframe_container_"+randomId).html(), randomId]);
            }
        }, 500);

    },
};