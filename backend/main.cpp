#include "crow.h"
#include <fstream>
#include <sstream>
#include <vector>
#include <ctime>
#include <algorithm>
#include <iomanip>

using namespace std;

// Utility: Get current timestamp
string getCurrentTimestamp() {
    time_t now = time(0);
    tm* ltm = localtime(&now);
    stringstream ss;
    ss << 1900 + ltm->tm_year << "-" 
       << setfill('0') << setw(2) << 1 + ltm->tm_mon << "-" 
       << setfill('0') << setw(2) << ltm->tm_mday << " "
       << setfill('0') << setw(2) << ltm->tm_hour << ":"
       << setfill('0') << setw(2) << ltm->tm_min;
    return ss.str();
}

// Function to update stock during purchase
void decreaseInventory(string itemsData) {
    stringstream ss(itemsData);
    string segment;
    while (getline(ss, segment, ';')) {
        size_t pos = segment.find('x');
        if (pos == string::npos) continue;
        string name = segment.substr(0, pos);
        int buyQty = stoi(segment.substr(pos + 1));

        ifstream fin("medicines.txt");
        ofstream fout("temp_med.txt");
        string line;
        while (getline(fin, line)) {
            stringstream ls(line);
            string id, n, p, q, c;
            getline(ls, id, ','); getline(ls, n, ','); 
            getline(ls, p, ','); getline(ls, q, ','); getline(ls, c, ',');
            if (n == name) {
                int newQty = max(0, stoi(q) - buyQty);
                fout << id << "," << n << "," << p << "," << newQty << "," << c << "\n";
            } else {
                fout << line << "\n";
            }
        }
        fin.close(); fout.close();
        remove("medicines.txt"); 
        rename("temp_med.txt", "medicines.txt");
    }
}

int main() {
    crow::SimpleApp app;

    // --- STATIC FILE SERVING ---
    CROW_ROUTE(app, "/")
    ([](const crow::request& req, crow::response& res) {
        res.set_static_file_info("static/index.html");
        res.end();
    });

    CROW_ROUTE(app, "/shop")
    ([](const crow::request& req, crow::response& res) {
        res.set_static_file_info("static/store.html");
        res.end();
    });

    CROW_ROUTE(app, "/admin")
    ([](const crow::request& req, crow::response& res) {
        res.set_static_file_info("static/dashboard.html");
        res.end();
    });

    CROW_ROUTE(app, "/static/<string>")
    ([](string f) {
        crow::response res;
        res.set_static_file_info("static/" + f);
        return res;
    });

    // --- AUTHENTICATION API ---
    CROW_ROUTE(app, "/register").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        if (!d) return crow::response(400, "Invalid JSON");
        
        string username = d["user"].s();
        string password = d["pass"].s();
        
        // Check if user already exists
        ifstream checkFile("users.txt");
        string line, u;
        while(getline(checkFile, line)) {
            stringstream ss(line);
            getline(ss, u, ',');
            if(u == username) {
                checkFile.close();
                return crow::response(409, "User already exists");
            }
        }
        checkFile.close();
        
        ofstream f("users.txt", ios::app);
        f << username << "," << password << ",customer\n";
        f.close();
        return crow::response(200, "Registration successful");
    });

    CROW_ROUTE(app, "/login").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        if (!d) return crow::response(400, "Invalid JSON");
        
        ifstream f("users.txt");
        string line, u, p, r;
        while(getline(f, line)) {
            stringstream ss(line);
            getline(ss, u, ','); getline(ss, p, ','); getline(ss, r, ',');
            if(u == d["user"].s() && p == d["pass"].s()) {
                f.close();
                return crow::response(200, r);
            }
        }
        f.close();
        return crow::response(401, "Invalid credentials");
    });

    // --- INVENTORY API ---
    CROW_ROUTE(app, "/view")
    ([]() {
        ifstream f("medicines.txt");
        vector<crow::json::wvalue> list;
        string line;
        while(getline(f, line)) {
            stringstream ss(line);
            string i, n, p, q, c;
            getline(ss, i, ','); getline(ss, n, ',');
            getline(ss, p, ','); getline(ss, q, ','); getline(ss, c, ',');
            if(!i.empty()) {
                crow::json::wvalue item;
                item["id"] = i;
                item["name"] = n;
                item["price"] = p;
                item["qty"] = q;
                item["cat"] = c;
                list.push_back(move(item));
            }
        }
        f.close();
        return crow::json::wvalue(list);
    });

    // --- ADD/UPDATE MEDICINE (ADMIN) ---
    CROW_ROUTE(app, "/add_medicine").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        if (!d) return crow::response(400);
        
        ofstream f("medicines.txt", ios::app);
        f << d["id"].s() << "," << d["name"].s() << "," 
          << d["price"].s() << "," << d["qty"].s() << "," 
          << d["cat"].s() << "\n";
        f.close();
        return crow::response(200);
    });

    CROW_ROUTE(app, "/update_medicine").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        string targetId = d["id"].s();
        
        ifstream fin("medicines.txt");
        ofstream fout("temp_med.txt");
        string line;
        bool found = false;
        
        while(getline(fin, line)) {
            stringstream ss(line);
            string id;
            getline(ss, id, ',');
            if(id == targetId) {
                fout << d["id"].s() << "," << d["name"].s() << "," 
                     << d["price"].s() << "," << d["qty"].s() << "," 
                     << d["cat"].s() << "\n";
                found = true;
            } else {
                fout << line << "\n";
            }
        }
        fin.close(); fout.close();
        remove("medicines.txt");
        rename("temp_med.txt", "medicines.txt");
        
        return crow::response(found ? 200 : 404);
    });

    CROW_ROUTE(app, "/delete_medicine").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        string targetId = d["id"].s();
        
        ifstream fin("medicines.txt");
        ofstream fout("temp_med.txt");
        string line;
        
        while(getline(fin, line)) {
            stringstream ss(line);
            string id;
            getline(ss, id, ',');
            if(id != targetId) {
                fout << line << "\n";
            }
        }
        fin.close(); fout.close();
        remove("medicines.txt");
        rename("temp_med.txt", "medicines.txt");
        
        return crow::response(200);
    });

    // --- ORDER MANAGEMENT ---
    CROW_ROUTE(app, "/order").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        string items = d["items"].s();
        decreaseInventory(items);
        
        ofstream f("orders.txt", ios::app);
        string orderId = "ORD" + to_string(time(0));
        f << orderId << "," << d["user"].s() << "," 
          << d["total"].s() << ",Pending," << items << "," 
          << getCurrentTimestamp() << "\n";
        f.close();
        return crow::response(200);
    });

    CROW_ROUTE(app, "/all_orders")
    ([]() {
        ifstream f("orders.txt");
        vector<crow::json::wvalue> list;
        string l;
        while(getline(f, l)) {
            stringstream ss(l);
            string id, u, t, s, it, ts;
            getline(ss, id, ','); getline(ss, u, ',');
            getline(ss, t, ','); getline(ss, s, ',');
            getline(ss, it, ','); getline(ss, ts, ',');
            
            crow::json::wvalue order;
            order["id"] = id;
            order["user"] = u;
            order["total"] = t;
            order["status"] = s;
            order["items"] = it;
            order["timestamp"] = ts;
            list.push_back(move(order));
        }
        f.close();
        return crow::json::wvalue(list);
    });

    CROW_ROUTE(app, "/update_order_status").methods("POST"_method)
    ([](const crow::request& req) {
        auto d = crow::json::load(req.body);
        string targetId = d["id"].s();
        string newStatus = d["status"].s();
        
        ifstream fin("orders.txt");
        ofstream fout("temp_orders.txt");
        string line;
        
        while(getline(fin, line)) {
            stringstream ss(line);
            string id, u, t, s, it, ts;
            getline(ss, id, ','); getline(ss, u, ',');
            getline(ss, t, ','); getline(ss, s, ',');
            getline(ss, it, ','); getline(ss, ts, ',');
            
            if(id == targetId) {
                fout << id << "," << u << "," << t << "," 
                     << newStatus << "," << it << "," << ts << "\n";
            } else {
                fout << line << "\n";
            }
        }
        fin.close(); fout.close();
        remove("orders.txt");
        rename("temp_orders.txt", "orders.txt");
        
        return crow::response(200);
    });

    // --- ANALYTICS ---
    CROW_ROUTE(app, "/analytics")
    ([]() {
        crow::json::wvalue stats;
        
        // Count total medicines
        ifstream mf("medicines.txt");
        int totalMeds = 0, lowStock = 0;
        string line;
        while(getline(mf, line)) {
            totalMeds++;
            stringstream ss(line);
            string i, n, p, q;
            getline(ss, i, ','); getline(ss, n, ',');
            getline(ss, p, ','); getline(ss, q, ',');
            if(!q.empty() && stoi(q) <10) lowStock++;
        }
        mf.close();
        
        // Count orders and revenue
        ifstream of("orders.txt");
        int totalOrders = 0, pendingOrders = 0;
        double totalRevenue = 0;
        while(getline(of, line)) {
            totalOrders++;
            stringstream ss(line);
            string id, u, t, s;
            getline(ss, id, ','); getline(ss, u, ',');
            getline(ss, t, ','); getline(ss, s, ',');
            if(!t.empty()) totalRevenue += stod(t);
            if(s == "Pending") pendingOrders++;
        }
        of.close();
        
        stats["totalMedicines"] = totalMeds;
        stats["lowStock"] = lowStock;
        stats["totalOrders"] = totalOrders;
        stats["pendingOrders"] = pendingOrders;
        stats["totalRevenue"] = totalRevenue;
        
        return stats;
    });

    cout << "🏥 RedCross Pharma Server Starting..." << endl;
    cout << "📍 Access at: http://localhost:18080" << endl;
    app.port(18080).multithreaded().run();
}