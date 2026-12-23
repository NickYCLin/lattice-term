#[tokio::main]
async fn main() {
    lattice_rdp::run_engine(tokio::io::stdin(), tokio::io::stdout()).await;
}
