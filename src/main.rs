use askama::Template;
use config::{App, UserManagement};
use rouille::{Request, Response, match_assets, start_server};

use crate::config::Config;

mod config;

struct Section {
    category: String,
    apps: Vec<App>,
}

struct User<'a> {
    name: &'a str,
    email: Option<&'a str>,
    groups: Option<&'a str>,
}

#[derive(Template)]
#[template(path = "index.html")]
struct HomeTemplate<'a> {
    title: String,
    user: Option<User<'a>>,
    logout_link: Option<String>,
    sections: &'a [Section],
}

fn header_value<'a>(request: &'a Request, name: &'static str) -> Option<&'a str> {
    request.header(name).filter(|value| !value.is_empty())
}

fn group_by_category(apps: Vec<App>) -> Vec<Section> {
    let mut sections: Vec<Section> = Vec::new();

    for app in apps {
        if let Some(section) = sections
            .iter_mut()
            .find(|section| section.category == app.category)
        {
            section.apps.push(app);
        } else {
            sections.push(Section {
                category: app.category.clone(),
                apps: vec![app],
            });
        }
    }
    sections
}

fn user_info<'a>(request: &'a &Request, management: &UserManagement) -> Option<User<'a>> {
    match management {
        config::UserManagement::Disable => None,
        config::UserManagement::HttpHeader => Some(User {
            name: header_value(request, "Remote-User")?,
            email: header_value(request, "Remote-Email"),
            groups: header_value(request, "Remote-Groups"),
        }),
    }
}

fn main() {
    let config: Config = Config::read().expect("impossible de charger la config");

    let sections = group_by_category(config.apps.clone());

    let assets_dir = std::env::var("ASSETS_DIR").unwrap_or_else(|_| "assets".to_string());

    start_server("0.0.0.0:1337", move |request| {
        if let Some(asset_request) = request.remove_prefix("/assets") {
            return match_assets(&asset_request, &assets_dir);
        }

        let html = HomeTemplate {
            title: config.title.clone(),
            user: user_info(&request, &config.user_management),
            sections: &sections,
            logout_link: config.logout_link.clone(),
        }
        .render()
        .unwrap();

        Response::html(html)
    });
}
