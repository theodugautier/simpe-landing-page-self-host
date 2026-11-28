use std::{fmt, fs::File, io::Read, path::PathBuf};

use serde::Deserialize;
use toml;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum UserManagement {
    Disable,
    HttpHeader,
}

#[derive(Debug, Deserialize, Clone)]
pub struct App {
    pub name: String,
    pub href: String,
    pub icon: String,
    pub category: String,
    pub description: String,
}

#[derive(Debug, Deserialize)]
pub struct Config {
    pub title: String,
    pub logout_link: Option<String>,
    pub user_management: UserManagement,
    pub apps: Vec<App>,
}

impl App {
    pub fn monogram(&self) -> String {
        self.name
            .chars()
            .next()
            .map(String::from)
            .unwrap_or_default()
    }
}

impl Config {
    pub fn read() -> std::io::Result<Self> {
        let path = std::env::var("CONFIG_PATH")
            .map(PathBuf::from)
            .unwrap_or_else(|_| PathBuf::from("config.toml"));

        let mut file = File::open(path)?;
        let mut contents = String::new();
        file.read_to_string(&mut contents)?;

        let config: Config = toml::from_str(&contents).expect("Invalid config.toml");

        Ok(config)
    }
}
