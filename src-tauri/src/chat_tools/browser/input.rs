use super::coordinate;
use serde_json::{json, Value};

pub(super) fn pointer_modifiers(args: &Value) -> u8 {
    u8::from(args["alt"] == true)
        | (u8::from(args["ctrl"] == true) << 1)
        | (u8::from(args["shift"] == true) << 3)
}

pub(super) fn mouse(
    action: &str,
    args: &Value,
    width: u64,
    height: u64,
) -> Result<Vec<Value>, String> {
    let left = coordinate(args, "x", width)?;
    let top = coordinate(args, "y", height)?;
    let (button, mask) = match args.get("button").map(Value::as_str) {
        None | Some(Some("left")) => ("left", 1),
        Some(Some("right")) => ("right", 2),
        Some(Some("middle")) => ("middle", 4),
        _ => return Err("不支援的滑鼠按鈕。".into()),
    };
    let modifiers = pointer_modifiers(args);
    let mut events =
        vec![json!({"type":"mouseMoved","x":left,"y":top,"buttons":0,"modifiers":modifiers})];
    if action == "move" {
        return Ok(events);
    }
    let (end_x, end_y) = if action == "drag" {
        (
            coordinate(args, "toX", width)?,
            coordinate(args, "toY", height)?,
        )
    } else {
        (left, top)
    };
    let count = match args.get("count").map(Value::as_u64) {
        None | Some(Some(1)) => 1,
        Some(Some(2)) if action == "click" => 2,
        _ => return Err("點擊次數無效。".into()),
    };
    let first = if action == "click" && args["secondClick"] == true {
        2
    } else {
        1
    };
    for index in first..=count.max(first) {
        events.push(json!({"type":"mousePressed","x":left,"y":top,"button":button,"buttons":mask,"clickCount":index}));
        if action == "drag" {
            for step in 1..=4 {
                let fraction = step as f64 / 4.0;
                events.push(json!({"type":"mouseMoved","x":left+(end_x-left)*fraction,"y":top+(end_y-top)*fraction,"button":button,"buttons":mask}));
            }
        }
        events.push(json!({"type":"mouseReleased","x":end_x,"y":end_y,"button":button,"buttons":0,"clickCount":index}));
    }
    for event in events.iter_mut().skip(1) {
        event["modifiers"] = json!(modifiers);
    }
    Ok(events)
}

const US_KEYS: &[(&str, &str, &str, u32)] = &[
    ("1", "!", "Digit1", 49),
    ("2", "@", "Digit2", 50),
    ("3", "#", "Digit3", 51),
    ("4", "$", "Digit4", 52),
    ("5", "%", "Digit5", 53),
    ("6", "^", "Digit6", 54),
    ("7", "&", "Digit7", 55),
    ("8", "*", "Digit8", 56),
    ("9", "(", "Digit9", 57),
    ("0", ")", "Digit0", 48),
    ("-", "_", "Minus", 189),
    ("=", "+", "Equal", 187),
    ("[", "{", "BracketLeft", 219),
    ("]", "}", "BracketRight", 221),
    ("\\", "|", "Backslash", 220),
    (";", ":", "Semicolon", 186),
    ("'", "\"", "Quote", 222),
    (",", "<", "Comma", 188),
    (".", ">", "Period", 190),
    ("/", "?", "Slash", 191),
    ("`", "~", "Backquote", 192),
];

fn key_info(key: &str) -> Option<(String, u32)> {
    let number = match key {
        "Enter" => 13,
        "Tab" => 9,
        "Escape" => 27,
        "Backspace" => 8,
        "Insert" => 45,
        "Delete" => 46,
        "Home" => 36,
        "End" => 35,
        "PageUp" => 33,
        "PageDown" => 34,
        "ArrowDown" => 40,
        "ArrowUp" => 38,
        "ArrowLeft" => 37,
        "ArrowRight" => 39,
        " " => return Some(("Space".into(), 32)),
        _ if key.len() == 1 => {
            let letter = key.as_bytes()[0].to_ascii_uppercase();
            let prefix = if letter.is_ascii_alphabetic() {
                "Key"
            } else {
                return None;
            };
            return Some((format!("{prefix}{}", letter as char), letter.into()));
        }
        _ => {
            let function = key.strip_prefix('F')?.parse::<u32>().ok()?;
            if !(1..=12).contains(&function) || key != format!("F{function}") {
                return None;
            }
            111 + function
        }
    };
    Some((key.into(), number))
}

pub(super) fn keys(args: &Value) -> Result<Vec<Value>, String> {
    let key = args["key"].as_str().ok_or("缺少按鍵。")?;
    let key = if key == "Space" { " " } else { key };
    if (args["ctrl"] == true && key.eq_ignore_ascii_case("v"))
        || (args["shift"] == true && key == "Insert")
    {
        return Err("請改用預覽貼上純文字。".into());
    }
    let (key, code, number, shift) = if let Some(&(plain, shifted, code, number)) = US_KEYS
        .iter()
        .find(|&&(plain, shifted, _, _)| key == plain || key == shifted)
    {
        let shift = args["shift"] == true || key == shifted;
        (
            if shift { shifted } else { plain },
            code.to_owned(),
            number,
            shift,
        )
    } else {
        let (code, number) = key_info(key).ok_or("這個按鍵尚未支援。")?;
        (
            key,
            code,
            number,
            key.len() == 1 && key.as_bytes()[0].is_ascii_uppercase(),
        )
    };
    let mut events = Vec::new();
    let mut releases = Vec::new();
    let mut mask = 0;
    for (name, label, bit, value) in [
        ("ctrl", "Control", 2, 17),
        ("alt", "Alt", 1, 18),
        ("shift", "Shift", 8, 16),
    ] {
        if args[name] == true || (name == "shift" && shift) {
            let mut event = json!({"type":"rawKeyDown","key":label,"code":format!("{label}Left"),"windowsVirtualKeyCode":value,"modifiers":mask|bit,"location":1});
            events.push(event.clone());
            event["type"] = json!("keyUp");
            event["modifiers"] = json!(mask);
            releases.push(event);
            mask |= bit;
        }
    }
    let key = if mask & 8 != 0 && key.len() == 1 {
        key.to_ascii_uppercase()
    } else {
        key.to_owned()
    };
    let mut event = json!({"type":"rawKeyDown","key":key,"code":code,"windowsVirtualKeyCode":number,"modifiers":mask});
    if mask & 3 == 0 && (key.len() == 1 || key == "Enter") {
        event["type"] = json!("keyDown");
        event["text"] = json!(if key == "Enter" { "\r" } else { &key });
    }
    events.push(event.clone());
    event.as_object_mut().unwrap().remove("text");
    event["type"] = json!("keyUp");
    events.push(event);
    events.extend(releases.into_iter().rev());
    Ok(events)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn symbols_use_physical_codes_and_shift() {
        for symbol in b' '..=b'~' {
            let key = (symbol as char).to_string();
            let events = keys(&json!({"key":key})).unwrap();
            assert_eq!(events[events.len() / 2 - 1]["text"], key);
            assert_eq!(events.last().unwrap()["modifiers"], 0);
        }
        let events = keys(&json!({"key":"?"})).unwrap();
        assert_eq!(events[1]["code"], "Slash");
        assert_eq!(events[1]["modifiers"], 8);
        assert_eq!(
            keys(&json!({"key":"2","shift":true})).unwrap()[1]["text"],
            "@"
        );
    }

    #[test]
    fn chords_release_in_reverse_and_do_not_insert_shortcut_text() {
        let events = keys(&json!({"key":"a","ctrl":true,"shift":true})).unwrap();
        assert_eq!(events.len(), 6);
        assert_eq!(events[2]["code"], "KeyA");
        assert_eq!(events[2]["modifiers"], 10);
        assert!(events.iter().all(|event| event.get("text").is_none()));
        assert_eq!(events[4]["key"], "Shift");
        assert_eq!(events[5]["modifiers"], 0);
        assert!(keys(&json!({"key":"F13"})).is_err());
        assert!(keys(&json!({"key":"V","ctrl":true})).is_err());
        assert!(keys(&json!({"key":"Insert","shift":true})).is_err());
    }

    #[test]
    fn pointer_validates_before_press_and_releases_at_destination() {
        let mut args = json!({"x":4,"y":2,"toX":100,"toY":3,"button":"right"});
        assert!(mouse("drag", &args, 100, 50).is_err());
        args["toX"] = json!(60);
        args["shift"] = json!(true);
        args["ctrl"] = json!(true);
        let events = mouse("drag", &args, 100, 50).unwrap();
        assert!(events.iter().all(|event| event["modifiers"] == 10));
        assert_eq!(events[2]["buttons"], 2);
        assert_eq!(events.last().unwrap()["x"], 60.0);
        assert_eq!(events.last().unwrap()["buttons"], 0);
        args["count"] = json!(2);
        assert_eq!(mouse("click", &args, 100, 50).unwrap()[4]["clickCount"], 2);
    }
}
