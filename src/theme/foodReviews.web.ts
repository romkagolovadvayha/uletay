export const FOOD_REVIEWS_WEB_CSS = `
.fest-artist-profile.fest-food-profile .fest-detail-copy h1{font-size:clamp(40px,7vw,84px);overflow-wrap:anywhere}
.fest-artist-profile.fest-food-profile .fest-detail-hero[data-has-image=false]{min-height:0;background:transparent}.fest-artist-profile.fest-food-profile .fest-detail-hero[data-has-image=false] .fest-detail-copy{padding:32px 24px 8px}
.fest-artist-profile.fest-food-profile .fest-detail-copy{padding-bottom:10px}.fest-food-profile .fest-detail-content{padding-top:0}
.fest-food-rating{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:8px 0 20px}
.fest-food-rating>p{margin:0;font-size:12px}.fest-food-rating-number{display:flex;align-items:baseline;gap:6px;min-height:38px}
.fest-food-rating-number strong{font:900 italic 42px/1.1 FestivalDisplay,sans-serif;color:var(--fest-yellow)}.fest-food-rating-number>span{color:var(--fest-muted);font-size:13px}
.fest-rating-stars{display:inline-flex;align-items:center;justify-content:center;align-self:center;gap:0;color:#9a828f;position:relative}
.fest-rating-stars>button{display:flex;align-items:center;justify-content:center;width:48px;height:48px;flex:0 0 48px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;transition:color 150ms,transform 150ms var(--fest-ease)}
.fest-rating-stars>span{display:flex;padding:0 4px}.fest-rating-stars [data-filled=true]{color:var(--fest-yellow)}.fest-rating-stars>button:active{transform:scale(.88)}
.fest-rating-stars>button:disabled{cursor:wait;opacity:.6}.fest-rating-stars--small{gap:2px;flex-shrink:0}.fest-rating-stars--small>span{padding:0}
.fest-food-rating>.fest-food-reviews-link{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;text-decoration:none}.fest-food-rating>.fest-food-reviews-link:hover{text-decoration:none}
.fest-food-review-form{display:flex;flex-direction:column;gap:14px;padding-top:18px;text-align:left}
.fest-food-review-form label{font-size:14px;font-weight:600}.fest-food-review-form textarea{display:block;box-sizing:border-box;width:100%;min-height:140px;max-height:240px;resize:vertical;border:1px solid var(--fest-line);border-radius:16px;background:rgba(255,255,255,.06);padding:14px;color:var(--fest-text);font:400 16px/1.5 FestivalSans,system-ui;caret-color:var(--fest-yellow)}
.fest-food-review-form textarea:focus{outline:2px solid var(--fest-yellow)!important;outline-offset:1px!important}.fest-food-review-form textarea::placeholder{color:var(--fest-muted)}
.fest-food-review-form small{font-size:12px;line-height:1.6}.fest-food-review-form>.fest-button,.fest-food-reviews>.fest-button{width:100%;justify-content:center;min-height:48px}
.fest-food-reviews{display:flex;flex-direction:column;gap:16px;text-align:left}.fest-food-reviews>p{margin:0;font-size:13px;line-height:1.6}
.fest-food-review{padding:16px;border:0;border-radius:18px;background:rgba(255,255,255,.06);margin-bottom:12px;text-align:left}
.fest-food-review>header{display:flex;align-items:center;gap:10px}.fest-food-review>header>img,.fest-food-review-avatar{width:36px;height:36px;flex:0 0 36px;border-radius:50%;object-fit:cover;background:rgba(255,255,255,.1)}
.fest-food-review-avatar{display:flex;align-items:center;justify-content:center}.fest-food-review>header>div{min-width:0;flex:1}.fest-food-review strong{display:block;font-size:13px;line-height:1.5;overflow-wrap:anywhere}.fest-food-review time{display:block;color:var(--fest-muted);font-size:10px;line-height:1.5}
.fest-food-review>p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.65;margin:14px 0 0}.fest-food-review>footer{display:flex;flex-wrap:wrap;gap:16px;margin-top:6px}.fest-food-review>footer button{font-size:12px;min-height:44px}
.fest-food-review-error{color:#ffc1cf;font-size:13px;line-height:1.6;margin:0}.fest-food-menu{padding:0 0 24px;text-align:left}.fest-food-menu>section{margin-bottom:28px}.fest-food-menu h2{font:900 italic 26px/1.2 FestivalDisplay,sans-serif;text-transform:uppercase;margin:0 0 10px}.fest-food-menu ul{list-style:none;padding:0;margin:0}.fest-food-menu li{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.1)}.fest-food-menu li>div{flex:1;min-width:0}.fest-food-menu li strong{font-size:14px;line-height:1.5;font-weight:600}.fest-food-menu li p,.fest-food-menu li small{display:block;color:var(--fest-muted);font-size:12px;line-height:1.6;margin:4px 0 0}.fest-food-menu li>span{max-width:35%;text-align:right;font-size:14px;line-height:1.5;font-weight:600;flex-shrink:0}
.fest-food-menu-heading{display:flex;flex-direction:column;gap:4px;margin-bottom:10px}.fest-food-menu-heading h2{margin:0}.fest-food-menu-heading>p{margin:0;color:var(--fest-muted);font-size:12px;font-weight:400;line-height:17px}
@media(max-width:380px){.fest-food-review>header{flex-wrap:wrap}.fest-food-review>header>.fest-rating-stars{margin-left:46px}.fest-food-profile .fest-detail-copy h1{font-size:40px}}
@media(prefers-reduced-motion:reduce){.fest-rating-stars>button{transition:none}}
@media(forced-colors:active){.fest-rating-stars [data-filled=true]{color:Highlight}.fest-food-review-form textarea:focus{outline-color:Highlight!important}}
`;
